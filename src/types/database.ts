/**
 * Types de la base Supabase.
 *
 * Ce fichier reflète le schéma défini dans supabase/migrations/. Il est
 * régénérable à tout moment après une modification de schéma :
 *
 *   npm run gen:types
 *
 * (voir scripts/generate-types.sh)
 */

export type OrderStatus =
  | 'pending'
  | 'paid'
  | 'in_production'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'refunded';

export type Database = {
  public: {
    Tables: {
      series: {
        Row: {
          id: string;
          slug: string;
          title: string;
          subtitle: string | null;
          description: string | null;
          location_label: string | null;
          cover_photo_id: string | null;
          position: number;
          published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          title: string;
          subtitle?: string | null;
          description?: string | null;
          location_label?: string | null;
          cover_photo_id?: string | null;
          position?: number;
          published?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['series']['Insert']>;
        Relationships: [];
      };

      photos: {
        Row: {
          id: string;
          series_id: string | null;
          slug: string;
          title: string;
          caption: string | null;
          story: string | null;
          location_name: string | null;
          country_code: string | null;
          latitude: number | null;
          longitude: number | null;
          map_zoom: number;
          taken_at: string | null;
          image_path: string;
          image_width: number | null;
          image_height: number | null;
          bw_image_path: string | null;
          bw_image_width: number | null;
          bw_image_height: number | null;
          blur_data_url: string | null;
          master_filename: string | null;
          photographer: string | null;
          is_black_and_white: boolean;
          position: number;
          published: boolean;
          publish_at: string | null;
          featured: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          series_id?: string | null;
          slug: string;
          title: string;
          caption?: string | null;
          story?: string | null;
          location_name?: string | null;
          country_code?: string | null;
          latitude?: number | null;
          longitude?: number | null;
          map_zoom?: number;
          taken_at?: string | null;
          image_path: string;
          image_width?: number | null;
          image_height?: number | null;
          bw_image_path?: string | null;
          bw_image_width?: number | null;
          bw_image_height?: number | null;
          blur_data_url?: string | null;
          master_filename?: string | null;
          photographer?: string | null;
          is_black_and_white?: boolean;
          position?: number;
          published?: boolean;
          publish_at?: string | null;
          featured?: boolean;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['photos']['Insert']>;
        Relationships: [];
      };

      print_options: {
        Row: {
          id: string;
          photo_id: string;
          sku: string;
          label: string;
          width_cm: number;
          height_cm: number;
          paper: string | null;
          framed: boolean;
          price_cents: number;
          currency: string;
          edition_size: number | null;
          editions_sold: number;
          available: boolean;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          photo_id: string;
          sku: string;
          label: string;
          width_cm: number;
          height_cm: number;
          paper?: string | null;
          framed?: boolean;
          price_cents: number;
          currency?: string;
          edition_size?: number | null;
          editions_sold?: number;
          available?: boolean;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['print_options']['Insert']>;
        Relationships: [];
      };

      customers: {
        Row: {
          id: string;
          email: string;
          full_name: string | null;
          phone: string | null;
          stripe_customer_id: string | null;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          full_name?: string | null;
          phone?: string | null;
          stripe_customer_id?: string | null;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['customers']['Insert']>;
        Relationships: [];
      };

      orders: {
        Row: {
          id: string;
          order_number: string;
          customer_id: string | null;
          email: string;
          status: OrderStatus;
          stripe_checkout_session_id: string | null;
          stripe_payment_intent_id: string | null;
          subtotal_cents: number;
          shipping_cents: number;
          tax_cents: number;
          total_cents: number;
          currency: string;
          shipping_name: string | null;
          shipping_line1: string | null;
          shipping_line2: string | null;
          shipping_postal_code: string | null;
          shipping_city: string | null;
          shipping_country: string | null;
          carrier: string | null;
          tracking_number: string | null;
          notes: string | null;
          created_at: string;
          updated_at: string;
          paid_at: string | null;
          shipped_at: string | null;
          collected_by: string | null;
        };
        Insert: {
          id?: string;
          order_number?: string;
          customer_id?: string | null;
          email: string;
          status?: OrderStatus;
          stripe_checkout_session_id?: string | null;
          stripe_payment_intent_id?: string | null;
          subtotal_cents?: number;
          shipping_cents?: number;
          tax_cents?: number;
          total_cents?: number;
          currency?: string;
          shipping_name?: string | null;
          shipping_line1?: string | null;
          shipping_line2?: string | null;
          shipping_postal_code?: string | null;
          shipping_city?: string | null;
          shipping_country?: string | null;
          carrier?: string | null;
          tracking_number?: string | null;
          notes?: string | null;
          created_at?: string;
          updated_at?: string;
          paid_at?: string | null;
          shipped_at?: string | null;
          collected_by?: string | null;
        };
        Update: Partial<Database['public']['Tables']['orders']['Insert']>;
        Relationships: [];
      };

      order_items: {
        Row: {
          id: string;
          order_id: string;
          print_option_id: string | null;
          photo_id: string | null;
          photo_title: string;
          photo_slug: string;
          option_label: string;
          option_sku: string;
          unit_price_cents: number;
          quantity: number;
          edition_number: number | null;
          total_cents: number | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          order_id: string;
          print_option_id?: string | null;
          photo_id?: string | null;
          photo_title: string;
          photo_slug: string;
          option_label: string;
          option_sku: string;
          unit_price_cents: number;
          quantity?: number;
          edition_number?: number | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['order_items']['Insert']>;
        Relationships: [];
      };

      exhibition_registrations: {
        Row: {
          id: string;
          first_name: string;
          last_name: string;
          email: string;
          phone: string;
          message: string | null;
          visit_days: string[] | null;
          visit_slots: string[] | null;
          created_at: string;
        };
        Insert: {
          id?: string;
          first_name: string;
          last_name: string;
          email: string;
          phone: string;
          message?: string | null;
          visit_days?: string[] | null;
          visit_slots?: string[] | null;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['exhibition_registrations']['Insert']>;
        Relationships: [];
      };

      admin_expenses: {
        Row: {
          id: string;
          paid_by: string;
          label: string;
          amount_cents: number;
          position: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          paid_by: string;
          label: string;
          amount_cents: number;
          position?: number;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['admin_expenses']['Insert']>;
        Relationships: [];
      };

      exhibition_waitlist: {
        Row: {
          id: string;
          email: string;
          first_name: string | null;
          locale: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          email: string;
          first_name?: string | null;
          locale?: string;
          created_at?: string;
        };
        Update: Partial<Database['public']['Tables']['exhibition_waitlist']['Insert']>;
        Relationships: [];
      };

      book_preorder_tiers: {
        Row: {
          id: string;
          slug: string;
          name: string;
          description: string | null;
          price_cents: number;
          currency: string;
          is_donation: boolean;
          stock_limit: number | null;
          claimed_count: number;
          book_units: number;
          published: boolean;
          position: number;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          slug: string;
          name: string;
          description?: string | null;
          price_cents: number;
          currency?: string;
          is_donation?: boolean;
          stock_limit?: number | null;
          claimed_count?: number;
          book_units?: number;
          published?: boolean;
          position?: number;
          created_at?: string;
          updated_at?: string;
        };
        Update: Partial<Database['public']['Tables']['book_preorder_tiers']['Insert']>;
        Relationships: [];
      };

      book_preorder_pledges: {
        Row: {
          id: string;
          tier_id: string;
          customer_id: string | null;
          email: string;
          full_name: string | null;
          phone: string | null;
          status: OrderStatus;
          stripe_checkout_session_id: string;
          stripe_payment_intent_id: string | null;
          quantity: number;
          unit_price_cents: number;
          amount_cents: number;
          currency: string;
          tier_slug_snapshot: string;
          tier_name_snapshot: string;
          is_donation: boolean;
          shipping_name: string | null;
          shipping_line1: string | null;
          shipping_line2: string | null;
          shipping_postal_code: string | null;
          shipping_city: string | null;
          shipping_country: string | null;
          notes: string | null;
          public_name: string | null;
          public_message: string | null;
          expo_promo_code: string | null;
          expo_promo_redeemed_at: string | null;
          extra_donation_cents: number;
          created_at: string;
          updated_at: string;
          paid_at: string | null;
          collected_by: string | null;
        };
        Insert: {
          id?: string;
          tier_id: string;
          customer_id?: string | null;
          email: string;
          full_name?: string | null;
          phone?: string | null;
          status?: OrderStatus;
          stripe_checkout_session_id: string;
          stripe_payment_intent_id?: string | null;
          quantity?: number;
          unit_price_cents: number;
          amount_cents: number;
          currency?: string;
          tier_slug_snapshot: string;
          tier_name_snapshot: string;
          is_donation?: boolean;
          shipping_name?: string | null;
          shipping_line1?: string | null;
          shipping_line2?: string | null;
          shipping_postal_code?: string | null;
          shipping_city?: string | null;
          shipping_country?: string | null;
          notes?: string | null;
          public_name?: string | null;
          public_message?: string | null;
          expo_promo_code?: string | null;
          expo_promo_redeemed_at?: string | null;
          extra_donation_cents?: number;
          created_at?: string;
          updated_at?: string;
          paid_at?: string | null;
          collected_by?: string | null;
        };
        Update: Partial<Database['public']['Tables']['book_preorder_pledges']['Insert']>;
        Relationships: [];
      };
    };

    Views: Record<never, never>;

    Functions: {
      assign_edition_numbers: {
        Args: { p_order_id: string };
        Returns: undefined;
      };
      generate_order_number: {
        Args: Record<never, never>;
        Returns: string;
      };
      claim_book_preorder_stock: {
        Args: { p_tier_id: string; p_quantity: number };
        Returns: undefined;
      };
      get_book_preorder_contributions: {
        Args: { p_limit?: number };
        Returns: {
          public_name: string | null;
          public_message: string | null;
          tier_slug: string;
          is_donation: boolean;
          created_at: string;
        }[];
      };
      exhibition_registration_exists: {
        Args: { p_first_name: string; p_email: string; p_phone: string };
        Returns: boolean;
      };
      get_book_preorder_progress: {
        Args: Record<never, never>;
        Returns: { book_units_total: number; raised_cents: number; pledges_count: number }[];
      };
    };

    Enums: {
      order_status: OrderStatus;
    };

    CompositeTypes: Record<never, never>;
  };
};

// ---------------------------------------------------------------------------
// Raccourcis utilisés dans toute l'application
// ---------------------------------------------------------------------------
type PublicTables = Database['public']['Tables'];

export type SeriesRow = PublicTables['series']['Row'];
export type PhotoRow = PublicTables['photos']['Row'];
export type PrintOptionRow = PublicTables['print_options']['Row'];
export type CustomerRow = PublicTables['customers']['Row'];
export type OrderRow = PublicTables['orders']['Row'];
export type OrderItemRow = PublicTables['order_items']['Row'];
export type ExhibitionRegistrationRow = PublicTables['exhibition_registrations']['Row'];
export type BookPreorderTierRow = PublicTables['book_preorder_tiers']['Row'];
export type BookPreorderPledgeRow = PublicTables['book_preorder_pledges']['Row'];

export type PhotoInsert = PublicTables['photos']['Insert'];
export type OrderInsert = PublicTables['orders']['Insert'];
export type OrderItemInsert = PublicTables['order_items']['Insert'];
export type ExhibitionRegistrationInsert = PublicTables['exhibition_registrations']['Insert'];
export type BookPreorderPledgeInsert = PublicTables['book_preorder_pledges']['Insert'];

/** Une photo accompagnée de ses options de tirage (page produit). */
export type PhotoWithOptions = PhotoRow & {
  series: Pick<SeriesRow, 'id' | 'slug' | 'title'> | null;
  print_options: PrintOptionRow[];
};

/** Une série accompagnée de sa photo de couverture (accueil). */
export type SeriesWithCover = SeriesRow & {
  cover_photo: PhotoRow | null;
};

/** Une photo de grille, avec son prix d'appel (le moins cher de ses tirages disponibles). */
export type PhotoWithMinPrice = PhotoRow & {
  minPriceCents: number | null;
};
