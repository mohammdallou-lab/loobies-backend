# Database schema

Generated from a migrated disposable PostgreSQL database. This is schema metadata only; it contains no user records. Monetary NUMERIC values cross the API as exact decimal strings.

Full relationships are available in the [SVG ERD](database.erd.svg) and its [Mermaid source](database.erd.mmd).

## admin_audit_events

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| actor_id | uuid | NO | FK |
| action | text | NO |  |
| subject_id | uuid | NO |  |
| created_at | timestamp with time zone | NO |  |

## admin_notification_reads

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| user_id | uuid | NO | PK, FK |
| notification_id | text | NO | PK |
| read_at | timestamp with time zone | NO |  |

## auth_actions

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| user_id | uuid | NO | FK |
| purpose | text | NO |  |
| channel | text | NO |  |
| destination | text | NO |  |
| auth_version | integer | NO |  |
| code_digest | text | NO |  |
| attempts | integer | NO |  |
| created_at | timestamp with time zone | NO |  |
| expires_at | timestamp with time zone | NO |  |
| consumed_at | timestamp with time zone | YES |  |

## box_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| status | USER-DEFINED | NO |  |
| box_id | uuid | NO | FK |
| keep_price_points | numeric | YES |  |

## boxes

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| pickup_address_snapshot | text | NO |  |
| status | USER-DEFINED | NO |  |
| ready_at | timestamp with time zone | YES |  |
| picked_up_at | timestamp with time zone | YES |  |
| returned_at | timestamp with time zone | YES |  |
| subscription_cycle_id | uuid | NO | FK |
| size_id | uuid | NO | FK |
| pickup_location_id | uuid | NO | FK |
| picked_up_by | uuid | YES | FK |
| returned_by | uuid | YES | FK |

## care_events

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| kind | USER-DEFINED | NO |  |
| notes | text | YES |  |
| occurred_at | timestamp with time zone | NO |  |
| garment_unit_id | uuid | NO | FK |
| garment_allocation_id | uuid | YES | FK |
| performed_by | uuid | NO | FK |

## cart_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| cart_id | uuid | NO | PK, FK |
| product_variant_id | uuid | NO | PK, FK |
| quantity | integer | NO |  |

## cart_lines

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| cart_id | uuid | NO | FK |
| kind | text | NO |  |
| selection | jsonb | NO |  |
| fingerprint | text | NO |  |
| quantity | integer | NO |  |

## cart_merges

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| cart_id | uuid | NO | PK, FK |
| request_key | uuid | NO | PK |
| request_hash | text | NO |  |

## carts

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| updated_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |

## checkout_results

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| checkout_id | uuid | NO | PK, FK |
| ordinal | integer | NO | PK |
| charged_points | numeric | NO |  |
| order_id | uuid | YES | FK |
| rental_id | uuid | YES | FK |
| subscription_id | uuid | YES | FK |

## children

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| nickname | text | NO |  |
| birth_month | date | NO |  |
| height_cm | smallint | YES |  |
| style | text | YES |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |
| archived_at | timestamp with time zone | YES |  |

## contact_us

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| platform | USER-DEFINED | NO |  |
| url | text | NO |  |
| is_active | boolean | NO |  |
| display_order | smallint | NO |  |
| created_at | timestamp with time zone | NO |  |
| updated_at | timestamp with time zone | NO |  |
| created_by | uuid | NO | FK |
| updated_by | uuid | YES | FK |

## delivery_tasks

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| kind | text | NO |  |
| sale_request_id | uuid | YES | FK |
| order_id | uuid | YES | FK |
| rental_id | uuid | YES | FK |
| worker_id | uuid | NO | FK |
| assigned_by | uuid | NO | FK |
| status | text | NO |  |
| assigned_at | timestamp with time zone | NO |  |
| started_at | timestamp with time zone | YES |  |
| completed_at | timestamp with time zone | YES |  |
| notes | text | YES |  |

## exchanges

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| status | USER-DEFINED | NO |  |
| requested_at | timestamp with time zone | NO |  |
| completed_at | timestamp with time zone | YES |  |
| old_box_id | uuid | NO | FK |
| replacement_box_id | uuid | YES | FK |
| requested_size_id | uuid | NO | FK |
| fee_points | numeric | NO |  |

## favorite_products

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| user_id | uuid | NO | PK, FK |
| product_id | uuid | NO | PK, FK |
| created_at | timestamp with time zone | NO |  |

## favorite_rentals

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| user_id | uuid | NO | PK, FK |
| garment_model_id | uuid | NO | PK, FK |
| created_at | timestamp with time zone | NO |  |

## garment_allocations

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| reserved_period | tstzrange | NO |  |
| status | USER-DEFINED | NO |  |
| created_at | timestamp with time zone | NO |  |
| released_at | timestamp with time zone | YES |  |
| garment_unit_id | uuid | NO | FK |
| box_item_id | uuid | YES | FK |
| rental_id | uuid | YES | FK |

## garment_models

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| name | text | NO |  |
| description | text | YES |  |
| rental_price_points | numeric | YES |  |
| status | USER-DEFINED | NO |  |
| image_storage_key | text | YES |  |

## garment_units

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| asset_code | text | NO |  |
| condition_status | USER-DEFINED | NO |  |
| created_at | timestamp with time zone | NO |  |
| garment_model_id | uuid | NO | FK |
| size_id | uuid | NO | FK |
| product_variant_id | uuid | YES | FK |
| sold_at | timestamp with time zone | YES |  |
| keep_price_points | numeric | YES |  |

## keep_purchases

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| charged_points | numeric | NO |  |
| created_at | timestamp with time zone | NO |  |
| box_item_id | uuid | NO | FK |

## order_draft_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| draft_id | uuid | NO | PK, FK |
| product_variant_id | uuid | NO | PK, FK |
| quantity | integer | NO |  |

## order_drafts

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| source | USER-DEFINED | NO |  |
| updated_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |

## order_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| product_name_snapshot | text | NO |  |
| size_label_snapshot | text | NO |  |
| quantity | integer | NO |  |
| unit_price_points | numeric | NO |  |
| order_id | uuid | NO | FK |
| product_variant_id | uuid | NO | FK |

## order_quote_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| quote_id | uuid | NO | PK, FK |
| product_variant_id | uuid | NO | PK, FK |
| quantity | integer | NO |  |
| unit_price_points | numeric | NO |  |

## order_quotes

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| source | USER-DEFINED | NO |  |
| total_points | numeric | NO |  |
| expires_at | timestamp with time zone | NO |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |

## orders

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| idempotency_key | uuid | NO |  |
| pickup_address_snapshot | text | NO |  |
| status | USER-DEFINED | NO |  |
| total_points | numeric | NO |  |
| created_at | timestamp with time zone | NO |  |
| ready_at | timestamp with time zone | YES |  |
| picked_up_at | timestamp with time zone | YES |  |
| user_id | uuid | NO | FK |
| quote_id | uuid | YES | FK |
| pickup_location_id | uuid | YES | FK |
| picked_up_by | uuid | YES | FK |
| request_hash | text | YES |  |
| bundle_id | uuid | YES | FK |
| bundle_name_snapshot | text | YES |  |
| bundle_price_snapshot | numeric | YES |  |

## otp_challenges

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| phone_e164 | text | YES |  |
| code_digest | text | NO |  |
| expires_at | timestamp with time zone | NO |  |
| attempt_count | integer | NO |  |
| consumed_at | timestamp with time zone | YES |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | YES | FK |
| channel | text | YES |  |
| destination | text | YES |  |
| auth_version | integer | NO |  |

## pickup_locations

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| name | text | NO |  |
| address | text | NO |  |
| is_active | boolean | NO |  |

## plan_sizes

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| plan_id | uuid | NO | PK, FK |
| size_id | uuid | NO | PK, FK |

## plans

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| name | text | NO |  |
| period_price_points | numeric | NO |  |
| item_count | integer | NO |  |
| status | USER-DEFINED | NO |  |
| period_months | integer | NO |  |
| exchange_limit | integer | NO |  |
| exchange_fee_points | numeric | NO |  |

## point_topups

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| payment_provider | text | NO |  |
| payment_reference | text | NO |  |
| amount_syp | numeric | NO |  |
| status | USER-DEFINED | NO |  |
| credited_points | numeric | YES |  |
| reviewed_at | timestamp with time zone | YES |  |
| rejection_reason | text | YES |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |
| reviewed_by | uuid | YES | FK |
| proof_key | text | YES |  |
| receiving_account | text | NO |  |

## product_images

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| storage_key | text | NO |  |
| sort_order | integer | NO |  |
| product_id | uuid | NO | FK |

## product_variants

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| sku | text | NO |  |
| available_qty | integer | NO |  |
| min_age_months | integer | YES |  |
| max_age_months | integer | YES |  |
| min_height_cm | smallint | YES |  |
| max_height_cm | smallint | YES |  |
| product_id | uuid | NO | FK |
| size_id | uuid | NO | FK |
| price_points | numeric | NO |  |

## products

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| name | text | NO |  |
| description | text | YES |  |
| condition | USER-DEFINED | NO |  |
| status | USER-DEFINED | NO |  |
| createdAt | timestamp with time zone | NO |  |
| updatedAt | timestamp with time zone | NO |  |
| deletedAt | timestamp with time zone | YES |  |
| seller_id | uuid | NO | FK |

## rental_price_options

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| garment_model_id | uuid | NO | FK |
| months | integer | NO |  |
| price_points | numeric | NO |  |
| conversion_price_points | numeric | YES |  |
| active | boolean | NO |  |

## rentals

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| idempotency_key | uuid | NO |  |
| pickup_address_snapshot | text | NO |  |
| charged_points | numeric | NO |  |
| status | USER-DEFINED | NO |  |
| created_at | timestamp with time zone | NO |  |
| ready_at | timestamp with time zone | YES |  |
| picked_up_at | timestamp with time zone | YES |  |
| returned_at | timestamp with time zone | YES |  |
| child_id | uuid | NO | FK |
| garment_model_id | uuid | NO | FK |
| size_id | uuid | NO | FK |
| pickup_location_id | uuid | YES | FK |
| picked_up_by | uuid | YES | FK |
| returned_by | uuid | YES | FK |
| price_option_id | uuid | YES | FK |
| duration_months | integer | YES |  |
| conversion_price_points | numeric | YES |  |
| due_at | timestamp with time zone | YES |  |
| inspection_at | timestamp with time zone | YES |  |
| purchased_at | timestamp with time zone | YES |  |
| request_hash | text | YES |  |
| user_id | uuid | NO | FK |

## sale_bundle_items

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| bundle_id | uuid | NO | PK, FK |
| variant_id | uuid | NO | PK, FK |

## sale_bundles

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| name | text | NO |  |
| price | numeric | NO |  |
| discount | integer | NO |  |
| height | integer | NO |  |
| size_id | uuid | NO | FK |
| audience | text | NO |  |
| image | text | YES |  |
| starts_at | timestamp with time zone | NO |  |
| ends_at | timestamp with time zone | NO |  |
| active | boolean | NO |  |
| created_at | timestamp with time zone | NO |  |
| image_storage_key | text | YES |  |

## sale_request_images

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| storage_key | text | NO |  |
| sort_order | integer | NO |  |
| sale_request_id | uuid | NO | FK |

## sale_requests

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| createdAt | timestamp with time zone | NO |  |
| updatedAt | timestamp with time zone | NO |  |
| deletedAt | timestamp with time zone | YES |  |
| name | character varying | NO |  |
| description | text | YES |  |
| condition | USER-DEFINED | NO |  |
| stock | integer | NO |  |
| min_age_months | integer | NO |  |
| max_age_months | integer | NO |  |
| min_height_cm | smallint | NO |  |
| max_height_cm | smallint | NO |  |
| price_points | numeric | YES |  |
| final_points | numeric | YES |  |
| status | USER-DEFINED | NO |  |
| seller_id | uuid | NO | FK |
| estimate_min_points | numeric | YES |  |
| estimate_max_points | numeric | YES |  |
| rejection_reason | character varying | YES |  |
| delivery_method | USER-DEFINED | YES |  |
| delivery_information | character varying | YES |  |
| received_at | timestamp with time zone | YES |  |
| reviewed_by | uuid | YES | FK |
| published_product_id | uuid | YES | FK |

## sessions

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| token_digest | text | NO |  |
| expires_at | timestamp with time zone | NO |  |
| revoked_at | timestamp with time zone | YES |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |

## sizes

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| code | text | NO |  |
| label | text | NO |  |
| min_height_cm | smallint | YES |  |
| max_height_cm | smallint | YES |  |
| size_rank | integer | NO |  |
| is_active | boolean | NO |  |
| min_age_months | integer | YES |  |
| max_age_months | integer | YES |  |

## storage_cleanup_jobs

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| storage_key | text | NO |  |
| status | text | NO |  |
| attempts | integer | NO |  |
| available_at | timestamp with time zone | NO |  |
| lease_until | timestamp with time zone | YES |  |
| lease_token | uuid | YES |  |
| created_at | timestamp with time zone | NO |  |
| updated_at | timestamp with time zone | NO |  |

## subscription_cycles

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| period_start | date | YES |  |
| period_end | date | YES |  |
| charged_points | numeric | NO |  |
| status | USER-DEFINED | NO |  |
| subscription_id | uuid | NO | FK |
| idempotency_key | uuid | YES |  |
| request_hash | text | YES |  |
| created_at | timestamp with time zone | NO |  |
| period_months | integer | NO |  |
| item_count | integer | NO |  |
| exchange_limit | integer | NO |  |
| exchange_fee_points | numeric | NO |  |
| allowed_size_ids | ARRAY | NO |  |

## subscriptions

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| idempotency_key | uuid | NO |  |
| status | USER-DEFINED | NO |  |
| started_at | timestamp with time zone | NO |  |
| closed_at | timestamp with time zone | YES |  |
| child_id | uuid | NO | FK |
| plan_id | uuid | NO | FK |
| requested_size_id | uuid | NO | FK |
| request_hash | text | YES |  |

## system_settings

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| section | text | NO | PK |
| value | jsonb | NO |  |
| updated_at | timestamp with time zone | NO |  |
| updated_by | uuid | YES | FK |

## trade_in_photos

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| storage_key | text | NO |  |
| sort_order | integer | NO |  |
| trade_in_id | uuid | NO | FK |

## trade_in_placements

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| created_at | timestamp with time zone | NO |  |
| trade_in_id | uuid | NO | FK |
| product_variant_id | uuid | YES | FK |
| garment_unit_id | uuid | YES | FK |
| placed_by | uuid | NO | FK |

## trade_ins

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| description | text | NO |  |
| condition | USER-DEFINED | NO |  |
| status | USER-DEFINED | NO |  |
| received_at | timestamp with time zone | YES |  |
| awarded_points | numeric | YES |  |
| reviewed_at | timestamp with time zone | YES |  |
| rejection_reason | text | YES |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |
| size_id | uuid | NO | FK |
| reviewed_by | uuid | YES | FK |

## unified_checkouts

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| user_id | uuid | NO | FK |
| request_key | uuid | NO |  |
| request_hash | text | NO |  |
| total_points | numeric | NO |  |
| created_at | timestamp with time zone | NO |  |

## user_workflow_events

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| user_id | uuid | NO | FK |
| kind | text | NO |  |
| reference_id | uuid | NO |  |
| status | text | NO |  |
| details | jsonb | NO |  |
| notify | boolean | NO |  |
| created_at | timestamp with time zone | NO |  |
| read_at | timestamp with time zone | YES |  |

## users

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| createdAt | timestamp with time zone | NO |  |
| updatedAt | timestamp with time zone | NO |  |
| deletedAt | timestamp with time zone | YES |  |
| phone_number | character varying | YES |  |
| name | character varying | NO |  |
| email | character varying | YES |  |
| password_hash | character varying | NO |  |
| role | USER-DEFINED | NO |  |
| status | USER-DEFINED | NO |  |
| locale | character varying | NO |  |
| city | text | YES |  |
| auth_version | integer | NO |  |
| theme | text | NO |  |
| email_verified_at | timestamp with time zone | YES |  |
| phone_verified_at | timestamp with time zone | YES |  |

## wallet_entries

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| kind | USER-DEFINED | NO |  |
| delta_points | numeric | NO |  |
| created_at | timestamp with time zone | NO |  |
| wallet_id | uuid | NO | FK |
| point_topup_id | uuid | YES | FK |
| trade_in_id | uuid | YES | FK |
| order_id | uuid | YES | FK |
| subscription_cycle_id | uuid | YES | FK |
| keep_purchase_id | uuid | YES | FK |
| rental_id | uuid | YES | FK |
| sale_request_id | uuid | YES | FK |
| event_key | text | YES |  |

## wallets

| Column | PostgreSQL type | Nullable | Key |
| --- | --- | --- | --- |
| id | uuid | NO | PK |
| balance_points | numeric | NO |  |
| created_at | timestamp with time zone | NO |  |
| user_id | uuid | NO | FK |

## Relationship notation

The ERD shows FK direction with generic one-to-many notation. PK/unique constraints can further restrict a relation to one-to-one; nullability and partial unique indexes must be read with the migrations.
