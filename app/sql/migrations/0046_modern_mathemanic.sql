CREATE INDEX "inquiries_user_id_idx" ON "inquiries" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "inquiries_order_item_id_idx" ON "inquiries" USING btree ("order_item_id");--> statement-breakpoint
CREATE INDEX "deliveries_order_id_idx" ON "deliveries" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "delivery_items_delivery_id_idx" ON "delivery_items" USING btree ("delivery_id");--> statement-breakpoint
CREATE INDEX "delivery_items_order_item_id_idx" ON "delivery_items" USING btree ("order_item_id");--> statement-breakpoint
CREATE INDEX "order_groups_user_id_created_at_idx" ON "order_groups" USING btree ("user_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "order_items_order_id_idx" ON "order_items" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "order_items_product_id_idx" ON "order_items" USING btree ("product_id");--> statement-breakpoint
CREATE INDEX "order_items_sku_id_idx" ON "order_items" USING btree ("sku_id");--> statement-breakpoint
CREATE INDEX "orders_order_group_id_idx" ON "orders" USING btree ("order_group_id");--> statement-breakpoint
CREATE INDEX "orders_seller_id_created_at_idx" ON "orders" USING btree ("seller_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "payment_attempts_order_group_id_idx" ON "payment_attempts" USING btree ("order_group_id");--> statement-breakpoint
CREATE INDEX "payments_order_group_id_idx" ON "payments" USING btree ("order_group_id");--> statement-breakpoint
CREATE INDEX "reviews_product_id_created_at_idx" ON "reviews" USING btree ("product_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "reviews_user_id_idx" ON "reviews" USING btree ("user_id");