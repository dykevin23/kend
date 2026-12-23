export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "13.0.5"
  }
  public: {
    Tables: {
      admin_seller_address: {
        Row: {
          address: string
          address_detail: string
          address_name: string
          address_type: Database["public"]["Enums"]["admin_address_type"]
          created_at: string
          id: string
          seller_id: string | null
          updated_at: string
          zone_code: string
        }
        ComputedFields: never
        Insert: {
          address: string
          address_detail: string
          address_name: string
          address_type: Database["public"]["Enums"]["admin_address_type"]
          created_at?: string
          id?: string
          seller_id?: string | null
          updated_at?: string
          zone_code: string
        }
        Update: {
          address?: string
          address_detail?: string
          address_name?: string
          address_type?: Database["public"]["Enums"]["admin_address_type"]
          created_at?: string
          id?: string
          seller_id?: string | null
          updated_at?: string
          zone_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_seller_address_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_seller_address_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_seller_address_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
        ]
      }
      admin_seller_members: {
        Row: {
          created_at: string
          id: string
          seller_id: string | null
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          seller_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          seller_id?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_seller_members_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_seller_members_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_seller_members_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "admin_seller_members_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      admin_sellers: {
        Row: {
          account_holder_name: string | null
          account_number: string | null
          address: string
          address_detail: string
          bank_name: string | null
          bizr_no: string
          business: string
          created_at: string
          cs_email: string | null
          cs_phone: string | null
          domain_id: string | null
          id: string
          mail_order_sales_exempt: boolean
          mail_order_sales_number: string | null
          name: string
          rejection_reason: string | null
          representative_name: string
          seller_code: string
          status: Database["public"]["Enums"]["seller_status"]
          updated_at: string
          zone_code: string
        }
        ComputedFields: never
        Insert: {
          account_holder_name?: string | null
          account_number?: string | null
          address: string
          address_detail: string
          bank_name?: string | null
          bizr_no: string
          business: string
          created_at?: string
          cs_email?: string | null
          cs_phone?: string | null
          domain_id?: string | null
          id?: string
          mail_order_sales_exempt?: boolean
          mail_order_sales_number?: string | null
          name: string
          rejection_reason?: string | null
          representative_name: string
          seller_code: string
          status?: Database["public"]["Enums"]["seller_status"]
          updated_at?: string
          zone_code: string
        }
        Update: {
          account_holder_name?: string | null
          account_number?: string | null
          address?: string
          address_detail?: string
          bank_name?: string | null
          bizr_no?: string
          business?: string
          created_at?: string
          cs_email?: string | null
          cs_phone?: string | null
          domain_id?: string | null
          id?: string
          mail_order_sales_exempt?: boolean
          mail_order_sales_number?: string | null
          name?: string
          rejection_reason?: string | null
          representative_name?: string
          seller_code?: string
          status?: Database["public"]["Enums"]["seller_status"]
          updated_at?: string
          zone_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "admin_sellers_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
      carts: {
        Row: {
          created_at: string
          id: string
          quantity: number
          sku_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          quantity?: number
          sku_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          quantity?: number
          sku_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "carts_sku_id_product_stock_keepings_id_fk"
            columns: ["sku_id"]
            isOneToOne: false
            referencedRelation: "product_stock_keepings"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "carts_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      children: {
        Row: {
          birth_date: string
          code: number
          created_at: string
          gender: Database["public"]["Enums"]["child_gender"] | null
          id: string
          is_dummy: boolean
          name: string | null
          nickname: string
          profile_image_url: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          birth_date: string
          code: number
          created_at?: string
          gender?: Database["public"]["Enums"]["child_gender"] | null
          id?: string
          is_dummy?: boolean
          name?: string | null
          nickname: string
          profile_image_url?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          birth_date?: string
          code?: number
          created_at?: string
          gender?: Database["public"]["Enums"]["child_gender"] | null
          id?: string
          is_dummy?: boolean
          name?: string | null
          nickname?: string
          profile_image_url?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "children_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      common_code_group: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      common_codes: {
        Row: {
          code: string
          created_at: string
          group_id: string | null
          id: string
          name: string
          updated_at: string
          use_yn: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          group_id?: string | null
          id?: string
          name: string
          updated_at?: string
          use_yn?: string
        }
        Update: {
          code?: string
          created_at?: string
          group_id?: string | null
          id?: string
          name?: string
          updated_at?: string
          use_yn?: string
        }
        Relationships: [
          {
            foreignKeyName: "common_codes_group_id_common_code_group_id_fk"
            columns: ["group_id"]
            isOneToOne: false
            referencedRelation: "common_code_group"
            referencedColumns: ["id"]
          },
        ]
      }
      deliveries: {
        Row: {
          courier: string | null
          created_at: string
          delivered_at: string | null
          id: string
          order_id: string
          shipped_at: string | null
          shipping_fee: number
          status: Database["public"]["Enums"]["delivery_status"]
          tracking_number: string | null
          tracking_synced_at: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          courier?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id: string
          shipped_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["delivery_status"]
          tracking_number?: string | null
          tracking_synced_at?: string | null
          updated_at?: string
        }
        Update: {
          courier?: string | null
          created_at?: string
          delivered_at?: string | null
          id?: string
          order_id?: string
          shipped_at?: string | null
          shipping_fee?: number
          status?: Database["public"]["Enums"]["delivery_status"]
          tracking_number?: string | null
          tracking_synced_at?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "deliveries_order_id_orders_id_fk"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      delivery_items: {
        Row: {
          created_at: string
          delivery_id: string
          id: string
          order_item_id: string
          purchase_confirmed_at: string | null
          quantity: number
          reason: Database["public"]["Enums"]["return_reason_type"] | null
          refunded_at: string | null
          reject_reason: string | null
          return_approved_at: string | null
          return_received_at: string | null
          status: Database["public"]["Enums"]["delivery_item_status"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivery_id: string
          id?: string
          order_item_id: string
          purchase_confirmed_at?: string | null
          quantity: number
          reason?: Database["public"]["Enums"]["return_reason_type"] | null
          refunded_at?: string | null
          reject_reason?: string | null
          return_approved_at?: string | null
          return_received_at?: string | null
          status?: Database["public"]["Enums"]["delivery_item_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_id?: string
          id?: string
          order_item_id?: string
          purchase_confirmed_at?: string | null
          quantity?: number
          reason?: Database["public"]["Enums"]["return_reason_type"] | null
          refunded_at?: string | null
          reject_reason?: string | null
          return_approved_at?: string | null
          return_received_at?: string | null
          status?: Database["public"]["Enums"]["delivery_item_status"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "delivery_items_delivery_id_deliveries_id_fk"
            columns: ["delivery_id"]
            isOneToOne: false
            referencedRelation: "deliveries"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "delivery_items_order_item_id_order_items_id_fk"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
        ]
      }
      domains: {
        Row: {
          code: string
          created_at: string
          id: string
          name: string
          updated_at: string
          use_yn: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
          use_yn: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
          use_yn?: string
        }
        Relationships: []
      }
      entity_status_history: {
        Row: {
          entity_id: string
          entity_type: string
          id: string
          occurred_at: string
          snapshot: Json | null
          status: string
        }
        ComputedFields: never
        Insert: {
          entity_id: string
          entity_type: string
          id?: string
          occurred_at?: string
          snapshot?: Json | null
          status: string
        }
        Update: {
          entity_id?: string
          entity_type?: string
          id?: string
          occurred_at?: string
          snapshot?: Json | null
          status?: string
        }
        Relationships: []
      }
      growth_records: {
        Row: {
          child_id: string
          created_at: string
          foot_size: number | null
          head_circumference: number | null
          height: number | null
          id: string
          measured_at: string
          updated_at: string
          weight: number | null
        }
        ComputedFields: never
        Insert: {
          child_id: string
          created_at?: string
          foot_size?: number | null
          head_circumference?: number | null
          height?: number | null
          id?: string
          measured_at: string
          updated_at?: string
          weight?: number | null
        }
        Update: {
          child_id?: string
          created_at?: string
          foot_size?: number | null
          head_circumference?: number | null
          height?: number | null
          id?: string
          measured_at?: string
          updated_at?: string
          weight?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "growth_records_child_id_children_id_fk"
            columns: ["child_id"]
            isOneToOne: false
            referencedRelation: "children"
            referencedColumns: ["id"]
          },
        ]
      }
      hashtags: {
        Row: {
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      inquiries: {
        Row: {
          answer: string | null
          answered_at: string | null
          category: Database["public"]["Enums"]["inquiry_category"]
          content: string
          created_at: string
          id: string
          order_item_id: string | null
          status: Database["public"]["Enums"]["inquiry_status"]
          title: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          answer?: string | null
          answered_at?: string | null
          category: Database["public"]["Enums"]["inquiry_category"]
          content: string
          created_at?: string
          id?: string
          order_item_id?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
          title: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          answer?: string | null
          answered_at?: string | null
          category?: Database["public"]["Enums"]["inquiry_category"]
          content?: string
          created_at?: string
          id?: string
          order_item_id?: string | null
          status?: Database["public"]["Enums"]["inquiry_status"]
          title?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "inquiries_order_item_id_order_items_id_fk"
            columns: ["order_item_id"]
            isOneToOne: false
            referencedRelation: "order_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inquiries_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      legal_documents: {
        Row: {
          content: string
          created_at: string
          created_by: string | null
          effective_at: string
          id: string
          published_at: string | null
          summary: string | null
          title: string
          type: Database["public"]["Enums"]["legal_document_type"]
          version: number
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          created_by?: string | null
          effective_at: string
          id?: string
          published_at?: string | null
          summary?: string | null
          title: string
          type: Database["public"]["Enums"]["legal_document_type"]
          version: number
        }
        Update: {
          content?: string
          created_at?: string
          created_by?: string | null
          effective_at?: string
          id?: string
          published_at?: string | null
          summary?: string | null
          title?: string
          type?: Database["public"]["Enums"]["legal_document_type"]
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "legal_documents_created_by_profiles_profile_id_fk"
            columns: ["created_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      main_categories: {
        Row: {
          code: string
          created_at: string
          domain_id: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          domain_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          domain_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "main_categories_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
      notices: {
        Row: {
          content: string
          created_at: string
          id: string
          is_visible: boolean
          target: Database["public"]["Enums"]["notice_target"]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          id?: string
          is_visible?: boolean
          target?: Database["public"]["Enums"]["notice_target"]
          title: string
          updated_at?: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          is_visible?: boolean
          target?: Database["public"]["Enums"]["notice_target"]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      notification_settings: {
        Row: {
          inquiry_updates: boolean
          marketing: boolean
          marketing_updated_at: string | null
          order_updates: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          inquiry_updates?: boolean
          marketing?: boolean
          marketing_updated_at?: string | null
          order_updates?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          inquiry_updates?: boolean
          marketing?: boolean
          marketing_updated_at?: string | null
          order_updates?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      notifications: {
        Row: {
          attempts: number
          body: string
          claimed_at: string | null
          created_at: string
          error: string | null
          id: string
          push_status: Database["public"]["Enums"]["push_status"]
          read_at: string | null
          sent_at: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          body: string
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          push_status?: Database["public"]["Enums"]["push_status"]
          read_at?: string | null
          sent_at?: string | null
          title: string
          type: Database["public"]["Enums"]["notification_type"]
          url?: string | null
          user_id: string
        }
        Update: {
          attempts?: number
          body?: string
          claimed_at?: string | null
          created_at?: string
          error?: string | null
          id?: string
          push_status?: Database["public"]["Enums"]["push_status"]
          read_at?: string | null
          sent_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["notification_type"]
          url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      ops_alerts: {
        Row: {
          detail: string | null
          first_at: string
          id: string
          kind: Database["public"]["Enums"]["ops_alert_kind"]
          last_at: string
          occurrences: number
          order_number: string | null
          resolution_note: string | null
          resolved_at: string | null
          resolved_by: string | null
          target_id: string
          title: string
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          first_at?: string
          id?: string
          kind: Database["public"]["Enums"]["ops_alert_kind"]
          last_at?: string
          occurrences?: number
          order_number?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          target_id: string
          title: string
        }
        Update: {
          detail?: string | null
          first_at?: string
          id?: string
          kind?: Database["public"]["Enums"]["ops_alert_kind"]
          last_at?: string
          occurrences?: number
          order_number?: string | null
          resolution_note?: string | null
          resolved_at?: string | null
          resolved_by?: string | null
          target_id?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "ops_alerts_resolved_by_profiles_profile_id_fk"
            columns: ["resolved_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      order_groups: {
        Row: {
          address: string
          address_detail: string | null
          created_at: string
          delivery_message: string | null
          id: string
          order_number: string
          paid_at: string | null
          payment_key: string | null
          payment_method:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          recipient_name: string
          recipient_phone: string
          status: Database["public"]["Enums"]["order_group_status"]
          total_amount: number
          total_discount_amount: number
          total_product_amount: number
          total_shipping_fee: number
          updated_at: string
          user_id: string | null
          zone_code: string
        }
        ComputedFields: never
        Insert: {
          address: string
          address_detail?: string | null
          created_at?: string
          delivery_message?: string | null
          id?: string
          order_number: string
          paid_at?: string | null
          payment_key?: string | null
          payment_method?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          recipient_name: string
          recipient_phone: string
          status?: Database["public"]["Enums"]["order_group_status"]
          total_amount: number
          total_discount_amount?: number
          total_product_amount: number
          total_shipping_fee: number
          updated_at?: string
          user_id?: string | null
          zone_code: string
        }
        Update: {
          address?: string
          address_detail?: string | null
          created_at?: string
          delivery_message?: string | null
          id?: string
          order_number?: string
          paid_at?: string | null
          payment_key?: string | null
          payment_method?:
            | Database["public"]["Enums"]["payment_method_type"]
            | null
          recipient_name?: string
          recipient_phone?: string
          status?: Database["public"]["Enums"]["order_group_status"]
          total_amount?: number
          total_discount_amount?: number
          total_product_amount?: number
          total_shipping_fee?: number
          updated_at?: string
          user_id?: string | null
          zone_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_groups_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      order_items: {
        Row: {
          base_shipping_fee: number
          created_at: string
          free_shipping_condition_value: number | null
          id: string
          main_image: string | null
          options: Json | null
          order_id: string
          product_code: string
          product_id: string | null
          product_name: string
          quantity: number
          regular_price: number
          sale_price: number
          ship_from_region: string | null
          shipping_fee_bearer: Database["public"]["Enums"]["shipping_fee_bearer"]
          shipping_fee_type: Database["public"]["Enums"]["shipping_fee_type"]
          sku_code: string
          sku_id: string | null
          subtotal: number
        }
        ComputedFields: never
        Insert: {
          base_shipping_fee?: number
          created_at?: string
          free_shipping_condition_value?: number | null
          id?: string
          main_image?: string | null
          options?: Json | null
          order_id: string
          product_code: string
          product_id?: string | null
          product_name: string
          quantity: number
          regular_price: number
          sale_price: number
          ship_from_region?: string | null
          shipping_fee_bearer?: Database["public"]["Enums"]["shipping_fee_bearer"]
          shipping_fee_type: Database["public"]["Enums"]["shipping_fee_type"]
          sku_code: string
          sku_id?: string | null
          subtotal: number
        }
        Update: {
          base_shipping_fee?: number
          created_at?: string
          free_shipping_condition_value?: number | null
          id?: string
          main_image?: string | null
          options?: Json | null
          order_id?: string
          product_code?: string
          product_id?: string | null
          product_name?: string
          quantity?: number
          regular_price?: number
          sale_price?: number
          ship_from_region?: string | null
          shipping_fee_bearer?: Database["public"]["Enums"]["shipping_fee_bearer"]
          shipping_fee_type?: Database["public"]["Enums"]["shipping_fee_type"]
          sku_code?: string
          sku_id?: string | null
          subtotal?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_orders_id_fk"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_sku_id_product_stock_keepings_id_fk"
            columns: ["sku_id"]
            isOneToOne: false
            referencedRelation: "product_stock_keepings"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          cancel_reason: string | null
          cancelled_by: Database["public"]["Enums"]["order_cancelled_by"] | null
          confirmed_at: string | null
          created_at: string
          id: string
          order_group_id: string
          order_number: string
          product_amount: number
          refund_error: string | null
          refunded_at: string | null
          seller_code: string
          seller_id: string
          seller_name: string
          shipping_fee: number
          status: Database["public"]["Enums"]["order_status"]
          total_amount: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancel_reason?: string | null
          cancelled_by?:
            | Database["public"]["Enums"]["order_cancelled_by"]
            | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          order_group_id: string
          order_number: string
          product_amount: number
          refund_error?: string | null
          refunded_at?: string | null
          seller_code: string
          seller_id: string
          seller_name: string
          shipping_fee: number
          status?: Database["public"]["Enums"]["order_status"]
          total_amount: number
          updated_at?: string
        }
        Update: {
          cancel_reason?: string | null
          cancelled_by?:
            | Database["public"]["Enums"]["order_cancelled_by"]
            | null
          confirmed_at?: string | null
          created_at?: string
          id?: string
          order_group_id?: string
          order_number?: string
          product_amount?: number
          refund_error?: string | null
          refunded_at?: string | null
          seller_code?: string
          seller_id?: string
          seller_name?: string
          shipping_fee?: number
          status?: Database["public"]["Enums"]["order_status"]
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_order_group_id_order_groups_id_fk"
            columns: ["order_group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "orders_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
        ]
      }
      payment_attempts: {
        Row: {
          amount: number | null
          created_at: string
          error_code: string | null
          error_message: string | null
          id: string
          order_group_id: string | null
          order_number: string
          payment_key: string | null
          result: Database["public"]["Enums"]["payment_attempt_result"]
          stage: Database["public"]["Enums"]["payment_attempt_stage"]
        }
        ComputedFields: never
        Insert: {
          amount?: number | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          order_group_id?: string | null
          order_number: string
          payment_key?: string | null
          result: Database["public"]["Enums"]["payment_attempt_result"]
          stage: Database["public"]["Enums"]["payment_attempt_stage"]
        }
        Update: {
          amount?: number | null
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          id?: string
          order_group_id?: string | null
          order_number?: string
          payment_key?: string | null
          result?: Database["public"]["Enums"]["payment_attempt_result"]
          stage?: Database["public"]["Enums"]["payment_attempt_stage"]
        }
        Relationships: [
          {
            foreignKeyName: "payment_attempts_order_group_id_order_groups_id_fk"
            columns: ["order_group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          approved_at: string | null
          card_acquirer_code: string | null
          card_approve_no: string | null
          card_installment_plan_months: number | null
          card_issuer_code: string | null
          card_number: string | null
          card_owner_type: string | null
          card_type: string | null
          created_at: string
          easy_pay_amount: number | null
          easy_pay_discount_amount: number | null
          easy_pay_provider: string | null
          id: string
          method: string | null
          order_group_id: string
          order_id: string
          payment_key: string
          raw_response: Json | null
          receipt_url: string | null
          requested_at: string | null
          status: string
          total_amount: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          card_acquirer_code?: string | null
          card_approve_no?: string | null
          card_installment_plan_months?: number | null
          card_issuer_code?: string | null
          card_number?: string | null
          card_owner_type?: string | null
          card_type?: string | null
          created_at?: string
          easy_pay_amount?: number | null
          easy_pay_discount_amount?: number | null
          easy_pay_provider?: string | null
          id?: string
          method?: string | null
          order_group_id: string
          order_id: string
          payment_key: string
          raw_response?: Json | null
          receipt_url?: string | null
          requested_at?: string | null
          status: string
          total_amount: number
        }
        Update: {
          approved_at?: string | null
          card_acquirer_code?: string | null
          card_approve_no?: string | null
          card_installment_plan_months?: number | null
          card_issuer_code?: string | null
          card_number?: string | null
          card_owner_type?: string | null
          card_type?: string | null
          created_at?: string
          easy_pay_amount?: number | null
          easy_pay_discount_amount?: number | null
          easy_pay_provider?: string | null
          id?: string
          method?: string | null
          order_group_id?: string
          order_id?: string
          payment_key?: string
          raw_response?: Json | null
          receipt_url?: string | null
          requested_at?: string | null
          status?: string
          total_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "payments_order_group_id_order_groups_id_fk"
            columns: ["order_group_id"]
            isOneToOne: false
            referencedRelation: "order_groups"
            referencedColumns: ["id"]
          },
        ]
      }
      platform_settings: {
        Row: {
          commission_rate: number
          free_shipping_threshold: number
          id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          commission_rate?: number
          free_shipping_threshold?: number
          id?: string
          updated_at?: string
        }
        Update: {
          commission_rate?: number
          free_shipping_threshold?: number
          id?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_deliveries: {
        Row: {
          address_id: string
          bundle_delivery: Database["public"]["Enums"]["bundle_delivery_type"]
          courier_company: Database["public"]["Enums"]["courier_company"]
          created_at: string
          delivery_method: Database["public"]["Enums"]["delivery_method_type"]
          free_shipping_condition: number | null
          id: string
          island_delivery: Database["public"]["Enums"]["island_delivery_type"]
          product_id: string
          shipping_days: number
          shipping_fee: number
          shipping_fee_type: Database["public"]["Enums"]["shipping_fee_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id: string
          bundle_delivery?: Database["public"]["Enums"]["bundle_delivery_type"]
          courier_company?: Database["public"]["Enums"]["courier_company"]
          created_at?: string
          delivery_method?: Database["public"]["Enums"]["delivery_method_type"]
          free_shipping_condition?: number | null
          id?: string
          island_delivery?: Database["public"]["Enums"]["island_delivery_type"]
          product_id: string
          shipping_days?: number
          shipping_fee?: number
          shipping_fee_type?: Database["public"]["Enums"]["shipping_fee_type"]
          updated_at?: string
        }
        Update: {
          address_id?: string
          bundle_delivery?: Database["public"]["Enums"]["bundle_delivery_type"]
          courier_company?: Database["public"]["Enums"]["courier_company"]
          created_at?: string
          delivery_method?: Database["public"]["Enums"]["delivery_method_type"]
          free_shipping_condition?: number | null
          id?: string
          island_delivery?: Database["public"]["Enums"]["island_delivery_type"]
          product_id?: string
          shipping_days?: number
          shipping_fee?: number
          shipping_fee_type?: Database["public"]["Enums"]["shipping_fee_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_deliveries_address_id_admin_seller_address_id_fk"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "admin_seller_address"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_deliveries_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_descriptions: {
        Row: {
          content: string | null
          created_at: string
          id: string
          product_id: string | null
          type: Database["public"]["Enums"]["description_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          created_at?: string
          id?: string
          product_id?: string | null
          type?: Database["public"]["Enums"]["description_type"]
          updated_at?: string
        }
        Update: {
          content?: string | null
          created_at?: string
          id?: string
          product_id?: string | null
          type?: Database["public"]["Enums"]["description_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_descriptions_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_details: {
        Row: {
          brand: string | null
          created_at: string
          id: string
          maker: string
          product_id: string | null
          size_notice_visible: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          brand?: string | null
          created_at?: string
          id?: string
          maker: string
          product_id?: string | null
          size_notice_visible?: boolean
          updated_at?: string
        }
        Update: {
          brand?: string | null
          created_at?: string
          id?: string
          maker?: string
          product_id?: string | null
          size_notice_visible?: boolean
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_details_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_images: {
        Row: {
          created_at: string
          id: string
          product_id: string | null
          sku_id: string | null
          sort_order: number
          type: Database["public"]["Enums"]["image_type"]
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          product_id?: string | null
          sku_id?: string | null
          sort_order?: number
          type?: Database["public"]["Enums"]["image_type"]
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          product_id?: string | null
          sku_id?: string | null
          sort_order?: number
          type?: Database["public"]["Enums"]["image_type"]
          updated_at?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_images_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_images_sku_id_product_stock_keepings_id_fk"
            columns: ["sku_id"]
            isOneToOne: false
            referencedRelation: "product_stock_keepings"
            referencedColumns: ["id"]
          },
        ]
      }
      product_likes: {
        Row: {
          created_at: string
          product_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          product_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          product_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_likes_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_likes_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      product_options: {
        Row: {
          created_at: string
          id: string
          option: string
          product_id: string | null
          system_option_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          option: string
          product_id?: string | null
          system_option_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          option?: string
          product_id?: string | null
          system_option_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_options_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_options_system_option_id_system_options_id_fk"
            columns: ["system_option_id"]
            isOneToOne: false
            referencedRelation: "system_options"
            referencedColumns: ["id"]
          },
        ]
      }
      product_returns: {
        Row: {
          address_id: string
          created_at: string
          id: string
          initial_shipping_fee: number
          product_id: string
          return_shipping_fee: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          address_id: string
          created_at?: string
          id?: string
          initial_shipping_fee?: number
          product_id: string
          return_shipping_fee?: number
          updated_at?: string
        }
        Update: {
          address_id?: string
          created_at?: string
          id?: string
          initial_shipping_fee?: number
          product_id?: string
          return_shipping_fee?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_returns_address_id_admin_seller_address_id_fk"
            columns: ["address_id"]
            isOneToOne: false
            referencedRelation: "admin_seller_address"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_returns_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_stock_keepings: {
        Row: {
          created_at: string
          id: string
          options: Json | null
          product_id: string | null
          regular_price: number | null
          sale_price: number | null
          sku_code: string
          status: Database["public"]["Enums"]["sales_status"]
          stock: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          options?: Json | null
          product_id?: string | null
          regular_price?: number | null
          sale_price?: number | null
          sku_code: string
          status?: Database["public"]["Enums"]["sales_status"]
          stock?: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          options?: Json | null
          product_id?: string | null
          regular_price?: number | null
          sale_price?: number | null
          sku_code?: string
          status?: Database["public"]["Enums"]["sales_status"]
          stock?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_stock_keepings_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_views: {
        Row: {
          product_id: string
          user_id: string
          viewed_at: string
        }
        ComputedFields: never
        Insert: {
          product_id: string
          user_id: string
          viewed_at?: string
        }
        Update: {
          product_id?: string
          user_id?: string
          viewed_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_views_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_views_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      products: {
        Row: {
          created_at: string
          domain_id: string | null
          id: string
          main_category: string
          name: string
          product_code: string
          seller_id: string | null
          status: Database["public"]["Enums"]["sales_status"]
          storage_folder: string
          sub_category: string
          target_age: Database["public"]["Enums"]["target_age_type"]
          target_gender: Database["public"]["Enums"]["target_gender_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          domain_id?: string | null
          id?: string
          main_category: string
          name: string
          product_code: string
          seller_id?: string | null
          status?: Database["public"]["Enums"]["sales_status"]
          storage_folder: string
          sub_category: string
          target_age?: Database["public"]["Enums"]["target_age_type"]
          target_gender?: Database["public"]["Enums"]["target_gender_type"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          domain_id?: string | null
          id?: string
          main_category?: string
          name?: string
          product_code?: string
          seller_id?: string | null
          status?: Database["public"]["Enums"]["sales_status"]
          storage_folder?: string
          sub_category?: string
          target_age?: Database["public"]["Enums"]["target_age_type"]
          target_gender?: Database["public"]["Enums"]["target_gender_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "products_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_main_category_main_categories_id_fk"
            columns: ["main_category"]
            isOneToOne: false
            referencedRelation: "main_categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "products_sub_category_sub_categories_id_fk"
            columns: ["sub_category"]
            isOneToOne: false
            referencedRelation: "sub_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar: string | null
          comment: string | null
          created_at: string
          introduction: string | null
          nickname: string
          phone: string | null
          profile_id: string
          role: Database["public"]["Enums"]["role"]
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          avatar?: string | null
          comment?: string | null
          created_at?: string
          introduction?: string | null
          nickname: string
          phone?: string | null
          profile_id: string
          role?: Database["public"]["Enums"]["role"]
          updated_at?: string
          username: string
        }
        Update: {
          avatar?: string | null
          comment?: string | null
          created_at?: string
          introduction?: string | null
          nickname?: string
          phone?: string | null
          profile_id?: string
          role?: Database["public"]["Enums"]["role"]
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      push_tokens: {
        Row: {
          created_at: string
          id: string
          last_seen_at: string
          platform: string
          token: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform: string
          token: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          last_seen_at?: string
          platform?: string
          token?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "push_tokens_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      review_images: {
        Row: {
          created_at: string
          id: string
          review_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          review_id: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          review_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "review_images_review_id_reviews_id_fk"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      review_reports: {
        Row: {
          created_at: string
          detail: string | null
          handled_at: string | null
          handled_by: string | null
          id: string
          reason: Database["public"]["Enums"]["review_report_reason"]
          reporter_id: string | null
          review_id: string
          status: Database["public"]["Enums"]["review_report_status"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          detail?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason: Database["public"]["Enums"]["review_report_reason"]
          reporter_id?: string | null
          review_id: string
          status?: Database["public"]["Enums"]["review_report_status"]
        }
        Update: {
          created_at?: string
          detail?: string | null
          handled_at?: string | null
          handled_by?: string | null
          id?: string
          reason?: Database["public"]["Enums"]["review_report_reason"]
          reporter_id?: string | null
          review_id?: string
          status?: Database["public"]["Enums"]["review_report_status"]
        }
        Relationships: [
          {
            foreignKeyName: "review_reports_handled_by_profiles_profile_id_fk"
            columns: ["handled_by"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "review_reports_reporter_id_profiles_profile_id_fk"
            columns: ["reporter_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "review_reports_review_id_reviews_id_fk"
            columns: ["review_id"]
            isOneToOne: false
            referencedRelation: "reviews"
            referencedColumns: ["id"]
          },
        ]
      }
      reviews: {
        Row: {
          content: string
          created_at: string
          delivery_item_id: string
          edited_at: string | null
          hidden_at: string | null
          hidden_reason: string | null
          id: string
          product_id: string
          rating: number
          seller_replied_at: string | null
          seller_reply: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          content: string
          created_at?: string
          delivery_item_id: string
          edited_at?: string | null
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: string
          product_id: string
          rating: number
          seller_replied_at?: string | null
          seller_reply?: string | null
          user_id?: string | null
        }
        Update: {
          content?: string
          created_at?: string
          delivery_item_id?: string
          edited_at?: string | null
          hidden_at?: string | null
          hidden_reason?: string | null
          id?: string
          product_id?: string
          rating?: number
          seller_replied_at?: string | null
          seller_reply?: string | null
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reviews_delivery_item_id_delivery_items_id_fk"
            columns: ["delivery_item_id"]
            isOneToOne: true
            referencedRelation: "delivery_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_product_id_products_id_fk"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reviews_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      seller_banners: {
        Row: {
          created_at: string
          display_order: number
          id: string
          image_url: string
          is_active: boolean
          seller_id: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          image_url: string
          is_active?: boolean
          seller_id: string
          title?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          image_url?: string
          is_active?: boolean
          seller_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_banners_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_banners_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_banners_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_hashtags: {
        Row: {
          created_at: string
          hashtag_id: string
          id: string
          seller_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          hashtag_id: string
          id?: string
          seller_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          hashtag_id?: string
          id?: string
          seller_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "seller_hashtags_hashtag_id_hashtags_id_fk"
            columns: ["hashtag_id"]
            isOneToOne: false
            referencedRelation: "hashtags"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_hashtags_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_hashtags_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "seller_hashtags_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
        ]
      }
      settlement_items: {
        Row: {
          commission_amount: number
          commission_rate: number
          created_at: string
          id: string
          paid_at: string | null
          period_end: string
          period_start: string
          seller_id: string
          settlement_amount: number
          shipping_reimbursement: number
          status: Database["public"]["Enums"]["settlement_status"]
          total_sales_amount: number
        }
        ComputedFields: never
        Insert: {
          commission_amount: number
          commission_rate: number
          created_at?: string
          id?: string
          paid_at?: string | null
          period_end: string
          period_start: string
          seller_id: string
          settlement_amount: number
          shipping_reimbursement?: number
          status?: Database["public"]["Enums"]["settlement_status"]
          total_sales_amount: number
        }
        Update: {
          commission_amount?: number
          commission_rate?: number
          created_at?: string
          id?: string
          paid_at?: string | null
          period_end?: string
          period_start?: string
          seller_id?: string
          settlement_amount?: number
          shipping_reimbursement?: number
          status?: Database["public"]["Enums"]["settlement_status"]
          total_sales_amount?: number
        }
        Relationships: [
          {
            foreignKeyName: "settlement_items_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_items_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "settlement_items_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
        ]
      }
      social_auth_tokens: {
        Row: {
          provider: Database["public"]["Enums"]["social_auth_provider"]
          refresh_token: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          provider: Database["public"]["Enums"]["social_auth_provider"]
          refresh_token: string
          updated_at?: string
          user_id: string
        }
        Update: {
          provider?: Database["public"]["Enums"]["social_auth_provider"]
          refresh_token?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "social_auth_tokens_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      store_likes: {
        Row: {
          created_at: string
          seller_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          seller_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          seller_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "store_likes_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_likes_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "admin_sellers_private"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_likes_seller_id_admin_sellers_id_fk"
            columns: ["seller_id"]
            isOneToOne: false
            referencedRelation: "seller_information_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "store_likes_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      sub_categories: {
        Row: {
          code: string
          created_at: string
          id: string
          main_category_id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          main_category_id: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          main_category_id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sub_categories_main_category_id_main_categories_id_fk"
            columns: ["main_category_id"]
            isOneToOne: false
            referencedRelation: "main_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      system_options: {
        Row: {
          code: string
          created_at: string
          domain_id: string
          id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          domain_id: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          domain_id?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "system_options_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
      user_addresses: {
        Row: {
          address: string
          address_detail: string | null
          created_at: string
          id: string
          is_default: boolean
          label: string
          recipient_name: string
          recipient_phone: string
          updated_at: string
          user_id: string
          zone_code: string
        }
        ComputedFields: never
        Insert: {
          address: string
          address_detail?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label: string
          recipient_name: string
          recipient_phone: string
          updated_at?: string
          user_id: string
          zone_code: string
        }
        Update: {
          address?: string
          address_detail?: string | null
          created_at?: string
          id?: string
          is_default?: boolean
          label?: string
          recipient_name?: string
          recipient_phone?: string
          updated_at?: string
          user_id?: string
          zone_code?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_addresses_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      user_blocks: {
        Row: {
          blocked_id: string
          blocker_id: string
          created_at: string
        }
        ComputedFields: never
        Insert: {
          blocked_id: string
          blocker_id: string
          created_at?: string
        }
        Update: {
          blocked_id?: string
          blocker_id?: string
          created_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_blocks_blocked_id_profiles_profile_id_fk"
            columns: ["blocked_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
          {
            foreignKeyName: "user_blocks_blocker_id_profiles_profile_id_fk"
            columns: ["blocker_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
      user_consents: {
        Row: {
          agreed: boolean
          created_at: string
          document_id: string | null
          id: string
          source: string
          type: Database["public"]["Enums"]["consent_type"]
          user_id: string
          version: number | null
        }
        ComputedFields: never
        Insert: {
          agreed: boolean
          created_at?: string
          document_id?: string | null
          id?: string
          source: string
          type: Database["public"]["Enums"]["consent_type"]
          user_id: string
          version?: number | null
        }
        Update: {
          agreed?: boolean
          created_at?: string
          document_id?: string | null
          id?: string
          source?: string
          type?: Database["public"]["Enums"]["consent_type"]
          user_id?: string
          version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "user_consents_document_id_legal_documents_id_fk"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "legal_documents"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_consents_user_id_profiles_profile_id_fk"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["profile_id"]
          },
        ]
      }
    }
    Views: {
      admin_sellers_private: {
        Row: {
          account_holder_name: string | null
          account_number: string | null
          address: string | null
          address_detail: string | null
          bank_name: string | null
          bizr_no: string | null
          business: string | null
          created_at: string | null
          cs_email: string | null
          cs_phone: string | null
          domain_id: string | null
          id: string | null
          mail_order_sales_exempt: boolean | null
          mail_order_sales_number: string | null
          name: string | null
          rejection_reason: string | null
          representative_name: string | null
          seller_code: string | null
          status: Database["public"]["Enums"]["seller_status"] | null
          updated_at: string | null
          zone_code: string | null
        }
        ComputedFields: never
        Insert: {
          account_holder_name?: string | null
          account_number?: string | null
          address?: string | null
          address_detail?: string | null
          bank_name?: string | null
          bizr_no?: string | null
          business?: string | null
          created_at?: string | null
          cs_email?: string | null
          cs_phone?: string | null
          domain_id?: string | null
          id?: string | null
          mail_order_sales_exempt?: boolean | null
          mail_order_sales_number?: string | null
          name?: string | null
          rejection_reason?: string | null
          representative_name?: string | null
          seller_code?: string | null
          status?: Database["public"]["Enums"]["seller_status"] | null
          updated_at?: string | null
          zone_code?: string | null
        }
        Update: {
          account_holder_name?: string | null
          account_number?: string | null
          address?: string | null
          address_detail?: string | null
          bank_name?: string | null
          bizr_no?: string | null
          business?: string | null
          created_at?: string | null
          cs_email?: string | null
          cs_phone?: string | null
          domain_id?: string | null
          id?: string | null
          mail_order_sales_exempt?: boolean | null
          mail_order_sales_number?: string | null
          name?: string | null
          rejection_reason?: string | null
          representative_name?: string | null
          seller_code?: string | null
          status?: Database["public"]["Enums"]["seller_status"] | null
          updated_at?: string | null
          zone_code?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "admin_sellers_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
      seller_information_view: {
        Row: {
          account_holder_name: string | null
          account_number: string | null
          address: string | null
          address_detail: string | null
          bank_name: string | null
          bizr_no: string | null
          business: string | null
          created_at: string | null
          cs_email: string | null
          cs_phone: string | null
          domain_id: string | null
          domain_name: string | null
          id: string | null
          mail_order_sales_exempt: boolean | null
          mail_order_sales_number: string | null
          name: string | null
          rejection_reason: string | null
          representative_name: string | null
          seller_code: string | null
          status: Database["public"]["Enums"]["seller_status"] | null
          updated_at: string | null
          zone_code: string | null
        }
        ComputedFields: never
        Relationships: [
          {
            foreignKeyName: "admin_sellers_domain_id_domains_id_fk"
            columns: ["domain_id"]
            isOneToOne: false
            referencedRelation: "domains"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      admin_resolve_ops_alert: {
        Args: { p_alert_id: string; p_note: string }
        Returns: undefined
      }
      admin_send_marketing: {
        Args: { p_body: string; p_title: string; p_url?: string }
        Returns: number
      }
      admin_set_review_hidden: {
        Args: { p_hidden: boolean; p_reason?: string; p_review_id: string }
        Returns: undefined
      }
      auto_confirm_purchase: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      calculate_monthly_settlements: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      call_process_refunds: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      call_process_returns: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      call_send_push: { Args: Record<PropertyKey, never>; Returns: undefined }
      can_create_review: {
        Args: { p_delivery_item_id: string; p_product_id: string }
        Returns: boolean
      }
      can_join_seller: { Args: { p_seller_id: string }; Returns: boolean }
      can_read_delivery: { Args: { p_delivery_id: string }; Returns: boolean }
      can_read_order: { Args: { p_order_id: string }; Returns: boolean }
      can_read_order_item: {
        Args: { p_order_item_id: string }
        Returns: boolean
      }
      can_register_seller: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      can_write_product_folder: { Args: { p_folder: string }; Returns: boolean }
      claim_pending_notifications: {
        Args: { p_limit?: number }
        Returns: {
          attempts: number
          body: string
          id: string
          title: string
          url: string
          user_id: string
        }[]
      }
      current_legal_documents: {
        Args: Record<PropertyKey, never>
        Returns: {
          content: string
          created_at: string
          created_by: string | null
          effective_at: string
          id: string
          published_at: string | null
          summary: string | null
          title: string
          type: Database["public"]["Enums"]["legal_document_type"]
          version: number
        }[]
        SetofOptions: {
          from: "*"
          to: "legal_documents"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      decrement_stock: {
        Args: { p_quantity: number; p_sku_id: string }
        Returns: undefined
      }
      enqueue_notification: {
        Args: {
          p_body: string
          p_title: string
          p_type: Database["public"]["Enums"]["notification_type"]
          p_url: string
          p_user_id: string
        }
        Returns: undefined
      }
      expire_pending_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_unconfirmed_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      expire_unshipped_orders: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      get_growth_percentile_history: {
        Args: { p_child_id: string; p_type: string }
        Returns: {
          age_months: number
          measured_at: string
          percentile: number
          value: number
        }[]
      }
      get_missing_consents: {
        Args: Record<PropertyKey, never>
        Returns: {
          document_id: string
          title: string
          type: Database["public"]["Enums"]["consent_type"]
          version: number
        }[]
      }
      get_my_phone: { Args: Record<PropertyKey, never>; Returns: string }
      get_product_like_count: {
        Args: { p_product_id: string }
        Returns: number
      }
      increment_stock: {
        Args: { p_quantity: number; p_sku_id: string }
        Returns: undefined
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_my_seller_code: { Args: { p_code: string }; Returns: boolean }
      is_profile_visible: { Args: { p_profile_id: string }; Returns: boolean }
      is_seller_of_delivery: {
        Args: { p_delivery_id: string }
        Returns: boolean
      }
      is_seller_of_order: { Args: { p_order_id: string }; Returns: boolean }
      is_seller_of_order_group: {
        Args: { p_order_group_id: string }
        Returns: boolean
      }
      is_seller_of_order_item: {
        Args: { p_order_item_id: string }
        Returns: boolean
      }
      is_seller_of_product: { Args: { p_product_id: string }; Returns: boolean }
      my_seller_ids: { Args: Record<PropertyKey, never>; Returns: string[] }
      owns_order_group: { Args: { p_order_group_id: string }; Returns: boolean }
      owns_order_item: { Args: { p_order_item_id: string }; Returns: boolean }
      raise_ops_alert: {
        Args: {
          p_detail?: string
          p_kind: Database["public"]["Enums"]["ops_alert_kind"]
          p_order_number?: string
          p_target_id: string
          p_title: string
        }
        Returns: string
      }
      register_push_token: {
        Args: { p_platform: string; p_token: string }
        Returns: undefined
      }
      resolve_ops_alert: {
        Args: {
          p_kind: Database["public"]["Enums"]["ops_alert_kind"]
          p_note?: string
          p_target_id: string
        }
        Returns: undefined
      }
      retry_push_notifications: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      review_auto_hide_threshold: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      unregister_push_token: { Args: { p_token: string }; Returns: undefined }
    }
    Enums: {
      admin_address_type: "SHIPPING" | "RETURN"
      bundle_delivery_type: "AVAILABLE" | "UNAVAILABLE"
      child_gender: "boy" | "girl"
      consent_type: "TERMS" | "PRIVACY" | "MARKETING" | "AGE_14"
      courier_company:
        | "CJ"
        | "POST"
        | "HANJIN"
        | "LOGEN"
        | "LOTTE"
        | "KDEXP"
        | "DAESIN"
        | "GSM"
        | "ILYANG"
        | "HDEXP"
      delivery_item_status:
        | "normal"
        | "cancelled"
        | "return_requested"
        | "returned"
        | "exchange_requested"
        | "exchanged"
      delivery_method_type:
        | "STANDARD"
        | "FRESH_FROZEN"
        | "CUSTOM_ORDER"
        | "PURCHASE_AGENCY"
        | "INSTALLATION_DIRECT"
      delivery_status:
        | "pending"
        | "preparing"
        | "shipped"
        | "in_transit"
        | "delivered"
        | "returning"
      description_type: "IMAGE" | "HTML"
      image_type: "MAIN" | "ADDITIONAL" | "SIZE_CHART"
      inquiry_category: "DELIVERY" | "PRODUCT" | "PAYMENT" | "ETC"
      inquiry_status: "pending" | "answered"
      island_delivery_type: "AVAILABLE" | "UNAVAILABLE"
      legal_document_type: "TERMS" | "PRIVACY" | "REFUND" | "MARKETING"
      notice_target: "ALL" | "SELLER" | "BUYER"
      notification_type:
        | "order_paid"
        | "order_shipped"
        | "order_delivered"
        | "order_cancelled"
        | "order_refunded"
        | "return_approved"
        | "inquiry_answered"
        | "review_hidden"
        | "marketing"
      ops_alert_kind:
        | "refund_failed"
        | "return_refund_failed"
        | "void_failed"
        | "tracking_failed"
      order_cancelled_by: "BUYER" | "SELLER" | "SYSTEM"
      order_group_status:
        | "payment_in_progress"
        | "payment_pending"
        | "paid"
        | "partially_refunded"
        | "refunded"
        | "cancelled"
        | "failed"
      order_status:
        | "pending"
        | "confirmed"
        | "preparing"
        | "shipped"
        | "delivered"
        | "cancelled"
      payment_attempt_result: "success" | "failed"
      payment_attempt_stage:
        | "confirm"
        | "status_check"
        | "void"
        | "fail_callback"
      payment_method_type:
        | "bank_transfer"
        | "credit_card"
        | "mobile_payment"
        | "easy_pay"
        | "virtual_account"
      push_status:
        | "pending"
        | "sending"
        | "sent"
        | "failed"
        | "skipped"
        | "no_device"
      return_reason_type:
        | "CHANGE_OF_MIND"
        | "DEFECT"
        | "WRONG_ITEM"
        | "DAMAGED"
        | "LOST"
      review_report_reason:
        | "SPAM"
        | "ABUSIVE"
        | "SEXUAL"
        | "PERSONAL_INFO"
        | "IRRELEVANT"
        | "OTHER"
      review_report_status: "PENDING" | "HIDDEN" | "DISMISSED"
      role: "customer" | "seller" | "administrator"
      sales_status:
        | "REGISTERED"
        | "PREPARE"
        | "SALE"
        | "SOLD_OUT"
        | "STOP"
        | "END"
      seller_status: "PENDING" | "APPROVED" | "REJECTED"
      settlement_status: "pending" | "paid"
      shipping_fee_bearer: "SELLER" | "PLATFORM"
      shipping_fee_type: "FREE" | "PAID" | "COD" | "CONDITIONAL"
      social_auth_provider: "apple" | "naver"
      target_age_type: "BABY" | "KIDS"
      target_gender_type: "GIRL" | "BOY" | "UNISEX"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      admin_address_type: ["SHIPPING", "RETURN"],
      bundle_delivery_type: ["AVAILABLE", "UNAVAILABLE"],
      child_gender: ["boy", "girl"],
      consent_type: ["TERMS", "PRIVACY", "MARKETING", "AGE_14"],
      courier_company: [
        "CJ",
        "POST",
        "HANJIN",
        "LOGEN",
        "LOTTE",
        "KDEXP",
        "DAESIN",
        "GSM",
        "ILYANG",
        "HDEXP",
      ],
      delivery_item_status: [
        "normal",
        "cancelled",
        "return_requested",
        "returned",
        "exchange_requested",
        "exchanged",
      ],
      delivery_method_type: [
        "STANDARD",
        "FRESH_FROZEN",
        "CUSTOM_ORDER",
        "PURCHASE_AGENCY",
        "INSTALLATION_DIRECT",
      ],
      delivery_status: [
        "pending",
        "preparing",
        "shipped",
        "in_transit",
        "delivered",
        "returning",
      ],
      description_type: ["IMAGE", "HTML"],
      image_type: ["MAIN", "ADDITIONAL", "SIZE_CHART"],
      inquiry_category: ["DELIVERY", "PRODUCT", "PAYMENT", "ETC"],
      inquiry_status: ["pending", "answered"],
      island_delivery_type: ["AVAILABLE", "UNAVAILABLE"],
      legal_document_type: ["TERMS", "PRIVACY", "REFUND", "MARKETING"],
      notice_target: ["ALL", "SELLER", "BUYER"],
      notification_type: [
        "order_paid",
        "order_shipped",
        "order_delivered",
        "order_cancelled",
        "order_refunded",
        "return_approved",
        "inquiry_answered",
        "review_hidden",
        "marketing",
      ],
      ops_alert_kind: [
        "refund_failed",
        "return_refund_failed",
        "void_failed",
        "tracking_failed",
      ],
      order_cancelled_by: ["BUYER", "SELLER", "SYSTEM"],
      order_group_status: [
        "payment_in_progress",
        "payment_pending",
        "paid",
        "partially_refunded",
        "refunded",
        "cancelled",
        "failed",
      ],
      order_status: [
        "pending",
        "confirmed",
        "preparing",
        "shipped",
        "delivered",
        "cancelled",
      ],
      payment_attempt_result: ["success", "failed"],
      payment_attempt_stage: [
        "confirm",
        "status_check",
        "void",
        "fail_callback",
      ],
      payment_method_type: [
        "bank_transfer",
        "credit_card",
        "mobile_payment",
        "easy_pay",
        "virtual_account",
      ],
      push_status: [
        "pending",
        "sending",
        "sent",
        "failed",
        "skipped",
        "no_device",
      ],
      return_reason_type: [
        "CHANGE_OF_MIND",
        "DEFECT",
        "WRONG_ITEM",
        "DAMAGED",
        "LOST",
      ],
      review_report_reason: [
        "SPAM",
        "ABUSIVE",
        "SEXUAL",
        "PERSONAL_INFO",
        "IRRELEVANT",
        "OTHER",
      ],
      review_report_status: ["PENDING", "HIDDEN", "DISMISSED"],
      role: ["customer", "seller", "administrator"],
      sales_status: [
        "REGISTERED",
        "PREPARE",
        "SALE",
        "SOLD_OUT",
        "STOP",
        "END",
      ],
      seller_status: ["PENDING", "APPROVED", "REJECTED"],
      settlement_status: ["pending", "paid"],
      shipping_fee_bearer: ["SELLER", "PLATFORM"],
      shipping_fee_type: ["FREE", "PAID", "COD", "CONDITIONAL"],
      social_auth_provider: ["apple", "naver"],
      target_age_type: ["BABY", "KIDS"],
      target_gender_type: ["GIRL", "BOY", "UNISEX"],
    },
  },
} as const
