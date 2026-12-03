import type { MigrationInterface, QueryRunner } from "typeorm";

export class DeliveryTasks1796350000000 implements MigrationInterface {
  async up(queryRunner: QueryRunner) {
    await queryRunner.query(`
      ALTER TYPE user_role_enum ADD VALUE IF NOT EXISTS 'DELIVERY_WORKER';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'PRICE_REJECTED';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'PICKUP_ASSIGNED';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'PICKUP_REFUSED';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'IN_WAREHOUSE';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'WASHING';
      ALTER TYPE sale_request_status_enum ADD VALUE IF NOT EXISTS 'PHOTOGRAPHED';
      ALTER TYPE orders_status_enum ADD VALUE IF NOT EXISTS 'PENDING_DELIVERY';
      ALTER TYPE orders_status_enum ADD VALUE IF NOT EXISTS 'OUT_FOR_DELIVERY';
      ALTER TYPE orders_status_enum ADD VALUE IF NOT EXISTS 'DELIVERED';
      ALTER TYPE rentals_status_enum ADD VALUE IF NOT EXISTS 'PENDING_DELIVERY';
      ALTER TYPE rentals_status_enum ADD VALUE IF NOT EXISTS 'OUT_FOR_DELIVERY';
      ALTER TYPE rentals_status_enum ADD VALUE IF NOT EXISTS 'RETURN_IN_PROGRESS';
      ALTER TABLE orders ALTER COLUMN pickup_location_id DROP NOT NULL;
      ALTER TABLE rentals ALTER COLUMN pickup_location_id DROP NOT NULL;
      CREATE TABLE delivery_tasks (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        kind text NOT NULL,
        sale_request_id uuid REFERENCES sale_requests(id),
        order_id uuid REFERENCES orders(id),
        rental_id uuid REFERENCES rentals(id),
        worker_id uuid NOT NULL REFERENCES users(id),
        assigned_by uuid NOT NULL REFERENCES users(id),
        status text NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'in_progress', 'completed', 'refused')),
        assigned_at timestamptz NOT NULL DEFAULT now(),
        started_at timestamptz,
        completed_at timestamptz,
        notes text,
        CHECK (
          num_nonnulls(sale_request_id, order_id, rental_id) = 1 AND (
            (kind = 'sale_pickup' AND sale_request_id IS NOT NULL) OR
            (kind = 'order_delivery' AND order_id IS NOT NULL) OR
            (kind IN ('rental_delivery', 'rental_return') AND rental_id IS NOT NULL)
          )
        ),
        CHECK ((status = 'pending') = (started_at IS NULL)),
        CHECK ((status IN ('completed', 'refused')) = (completed_at IS NOT NULL)),
        UNIQUE (sale_request_id),
        UNIQUE (order_id),
        UNIQUE (kind, rental_id)
      );
      CREATE INDEX delivery_tasks_worker_status
        ON delivery_tasks(worker_id, status, assigned_at DESC);
      CREATE TABLE user_workflow_events (
        id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id uuid NOT NULL REFERENCES users(id),
        kind text NOT NULL CHECK (kind IN ('sale_request','order','rental','topup')),
        reference_id uuid NOT NULL,
        status text NOT NULL,
        details jsonb NOT NULL DEFAULT '{}'::jsonb,
        notify boolean NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        read_at timestamptz
      );
      CREATE INDEX workflow_events_reference
        ON user_workflow_events(user_id, kind, reference_id, created_at);
      CREATE INDEX workflow_events_notifications
        ON user_workflow_events(user_id, created_at DESC, id) WHERE notify;
      CREATE INDEX workflow_events_unread
        ON user_workflow_events(user_id) WHERE notify AND read_at IS NULL;

      CREATE FUNCTION record_user_workflow_event() RETURNS trigger LANGUAGE plpgsql AS $$
      DECLARE
        owner_id uuid;
        deliver boolean;
        payload jsonb := '{}'::jsonb;
        next_status text := NEW.status::text;
      BEGIN
        IF TG_OP='UPDATE' AND NEW.status IS NOT DISTINCT FROM OLD.status THEN
          RETURN NEW;
        END IF;
        IF TG_ARGV[0]='sale_request' THEN
          owner_id := NEW.seller_id;
          deliver := next_status NOT IN ('AWAITING_RECEIPT','PRICE_REJECTED');
          payload := jsonb_strip_nulls(jsonb_build_object(
            'minPoints', CASE WHEN next_status='APPROVED' THEN NEW.estimate_min_points::text END,
            'maxPoints', CASE WHEN next_status='APPROVED' THEN NEW.estimate_max_points::text END,
            'finalPoints', CASE WHEN next_status='RECEIVED' THEN NEW.final_points::text END,
            'reason', CASE WHEN next_status IN ('REJECTED','PICKUP_REFUSED') THEN NEW.rejection_reason END
          ));
        ELSE
          owner_id := NEW.user_id;
          deliver := TG_ARGV[0]<>'topup' OR next_status IN ('APPROVED','REJECTED');
          IF TG_ARGV[0]='topup' THEN
            payload := jsonb_strip_nulls(jsonb_build_object(
              'creditedPoints', NEW.credited_points::text,
              'reason', NEW.rejection_reason));
          END IF;
        END IF;
        INSERT INTO user_workflow_events(user_id,kind,reference_id,status,details,notify)
        VALUES(owner_id,TG_ARGV[0],NEW.id,next_status,payload,deliver);
        RETURN NEW;
      END $$;
      CREATE TRIGGER sale_request_workflow_event AFTER INSERT OR UPDATE OF status
        ON sale_requests FOR EACH ROW EXECUTE FUNCTION record_user_workflow_event('sale_request');
      CREATE TRIGGER order_workflow_event AFTER INSERT OR UPDATE OF status
        ON orders FOR EACH ROW EXECUTE FUNCTION record_user_workflow_event('order');
      CREATE TRIGGER rental_workflow_event AFTER INSERT OR UPDATE OF status
        ON rentals FOR EACH ROW EXECUTE FUNCTION record_user_workflow_event('rental');
      CREATE TRIGGER topup_workflow_event AFTER INSERT OR UPDATE OF status
        ON point_topups FOR EACH ROW EXECUTE FUNCTION record_user_workflow_event('topup');
      INSERT INTO user_workflow_events(user_id,kind,reference_id,status,notify)
        SELECT seller_id,'sale_request',id,status::text,false FROM sale_requests
        WHERE "deletedAt" IS NULL;`);
  }

  async down(queryRunner: QueryRunner) {
    const [{ used }] = await queryRunner.query(`
      SELECT EXISTS (SELECT 1 FROM delivery_tasks)
        OR EXISTS (SELECT 1 FROM user_workflow_events)
        OR EXISTS (SELECT 1 FROM users WHERE role::text='DELIVERY_WORKER')
        OR EXISTS (SELECT 1 FROM orders WHERE pickup_location_id IS NULL)
        OR EXISTS (SELECT 1 FROM rentals WHERE pickup_location_id IS NULL)
        OR EXISTS (SELECT 1 FROM sale_requests WHERE status::text IN
          ('PRICE_REJECTED','PICKUP_ASSIGNED','PICKUP_REFUSED','IN_WAREHOUSE','WASHING','PHOTOGRAPHED'))
        AS used`);
    if (used) throw new Error("Delivery data exists; use a forward migration");
    // PostgreSQL does not support removing enum labels in place.
    await queryRunner.query(`
      DROP TRIGGER topup_workflow_event ON point_topups;
      DROP TRIGGER rental_workflow_event ON rentals;
      DROP TRIGGER order_workflow_event ON orders;
      DROP TRIGGER sale_request_workflow_event ON sale_requests;
      DROP FUNCTION record_user_workflow_event();
      DROP TABLE user_workflow_events;
      DROP TABLE delivery_tasks;
      ALTER TABLE rentals ALTER COLUMN pickup_location_id SET NOT NULL;
      ALTER TABLE orders ALTER COLUMN pickup_location_id SET NOT NULL;`);
  }
}
