// A confirmed intake credits the seller. Keep published sales from older releases eligible.
export const sellerStatus = `EXISTS(
  SELECT 1 FROM sale_requests s WHERE s.seller_id=u.id
    AND (s.status='PUBLISHED' OR (s.received_at IS NOT NULL AND s.final_points IS NOT NULL))
)`;
