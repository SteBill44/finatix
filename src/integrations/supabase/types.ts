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
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      admin_audit_logs: {
        Row: {
          action: string
          admin_user_id: string
          created_at: string
          entity_id: string | null
          entity_name: string | null
          entity_type: string
          id: string
          ip_address: string | null
          new_values: Json | null
          old_values: Json | null
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          admin_user_id: string
          created_at?: string
          entity_id?: string | null
          entity_name?: string | null
          entity_type: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
        }
        Update: {
          action?: string
          admin_user_id?: string
          created_at?: string
          entity_id?: string | null
          entity_name?: string | null
          entity_type?: string
          id?: string
          ip_address?: string | null
          new_values?: Json | null
          old_values?: Json | null
          user_agent?: string | null
        }
        Relationships: []
      }
      ai_chat_messages: {
        Row: {
          content: string
          course_id: string | null
          created_at: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          course_id?: string | null
          created_at?: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          content?: string
          course_id?: string | null
          created_at?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "ai_chat_messages_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      announcements: {
        Row: {
          course_id: string | null
          created_at: string
          created_by: string | null
          ends_at: string | null
          id: string
          is_active: boolean
          message: string
          starts_at: string | null
          target_audience: string
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          message: string
          starts_at?: string | null
          target_audience?: string
          title: string
          type?: string
          updated_at?: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          created_by?: string | null
          ends_at?: string | null
          id?: string
          is_active?: boolean
          message?: string
          starts_at?: string | null
          target_audience?: string
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "announcements_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      badges: {
        Row: {
          category: string
          created_at: string
          description: string
          icon: string
          id: string
          name: string
          requirement_type: string
          requirement_value: number
        }
        ComputedFields: never
        Insert: {
          category: string
          created_at?: string
          description: string
          icon: string
          id?: string
          name: string
          requirement_type: string
          requirement_value: number
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          name?: string
          requirement_type?: string
          requirement_value?: number
        }
        Relationships: []
      }
      certificates: {
        Row: {
          certificate_number: string
          course_id: string
          created_at: string
          id: string
          issued_at: string
          pdf_url: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          certificate_number: string
          course_id: string
          created_at?: string
          id?: string
          issued_at?: string
          pdf_url?: string | null
          user_id: string
        }
        Update: {
          certificate_number?: string
          course_id?: string
          created_at?: string
          id?: string
          issued_at?: string
          pdf_url?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      corporate_accounts: {
        Row: {
          company_name: string
          contact_email: string
          contact_name: string | null
          created_at: string | null
          employee_count: number | null
          id: string
          notes: string | null
          phone: string | null
          status: string | null
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          contact_email: string
          contact_name?: string | null
          created_at?: string | null
          employee_count?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Update: {
          company_name?: string
          contact_email?: string
          contact_name?: string | null
          created_at?: string | null
          employee_count?: number | null
          id?: string
          notes?: string | null
          phone?: string | null
          status?: string | null
          updated_at?: string | null
        }
        Relationships: []
      }
      corporate_enrollments: {
        Row: {
          corporate_account_id: string | null
          enrolled_at: string | null
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          corporate_account_id?: string | null
          enrolled_at?: string | null
          id?: string
          user_id: string
        }
        Update: {
          corporate_account_id?: string | null
          enrolled_at?: string | null
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "corporate_enrollments_corporate_account_id_fkey"
            columns: ["corporate_account_id"]
            isOneToOne: false
            referencedRelation: "corporate_accounts"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_estimates: {
        Row: {
          ai_cost: number
          created_at: string
          date: string
          db_cost: number
          edge_function_cost: number
          id: string
          storage_cost: number
          total_cost: number
          usage_data: Json | null
        }
        ComputedFields: never
        Insert: {
          ai_cost?: number
          created_at?: string
          date?: string
          db_cost?: number
          edge_function_cost?: number
          id?: string
          storage_cost?: number
          total_cost?: number
          usage_data?: Json | null
        }
        Update: {
          ai_cost?: number
          created_at?: string
          date?: string
          db_cost?: number
          edge_function_cost?: number
          id?: string
          storage_cost?: number
          total_cost?: number
          usage_data?: Json | null
        }
        Relationships: []
      }
      course_editorial_approvals: {
        Row: {
          approved: boolean
          approved_at: string | null
          approved_by: string | null
          course_id: string
          notes: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          course_id: string
          notes?: string | null
          updated_at?: string
        }
        Update: {
          approved?: boolean
          approved_at?: string | null
          approved_by?: string | null
          course_id?: string
          notes?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_editorial_approvals_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_purchases: {
        Row: {
          amount_total: number | null
          bundle_label: string | null
          charge_id: string | null
          course_id: string | null
          created_at: string
          currency: string | null
          customer_email: string | null
          disputed_at: string | null
          environment: string
          id: string
          order_total: number | null
          payment_intent_id: string | null
          price_id: string | null
          refunded_at: string | null
          status: string
          stripe_customer_id: string | null
          stripe_session_id: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          amount_total?: number | null
          bundle_label?: string | null
          charge_id?: string | null
          course_id?: string | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          disputed_at?: string | null
          environment?: string
          id?: string
          order_total?: number | null
          payment_intent_id?: string | null
          price_id?: string | null
          refunded_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id: string
          user_id?: string | null
        }
        Update: {
          amount_total?: number | null
          bundle_label?: string | null
          charge_id?: string | null
          course_id?: string | null
          created_at?: string
          currency?: string | null
          customer_email?: string | null
          disputed_at?: string | null
          environment?: string
          id?: string
          order_total?: number | null
          payment_intent_id?: string | null
          price_id?: string | null
          refunded_at?: string | null
          status?: string
          stripe_customer_id?: string | null
          stripe_session_id?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_purchases_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_reviews: {
        Row: {
          content: string | null
          course_id: string
          created_at: string
          helpful_count: number | null
          id: string
          is_verified_purchase: boolean | null
          rating: number
          title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          course_id: string
          created_at?: string
          helpful_count?: number | null
          id?: string
          is_verified_purchase?: boolean | null
          rating: number
          title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string | null
          course_id?: string
          created_at?: string
          helpful_count?: number | null
          id?: string
          is_verified_purchase?: boolean | null
          rating?: number
          title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_reviews_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      course_syllabuses: {
        Row: {
          course_id: string
          created_at: string
          id: string
          objective: string | null
          syllabus_areas: NonNullable<Json>
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          objective?: string | null
          syllabus_areas?: NonNullable<Json>
          updated_at?: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          objective?: string | null
          syllabus_areas?: NonNullable<Json>
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "course_syllabuses_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: true
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      courses: {
        Row: {
          created_at: string
          description: string | null
          duration_hours: number | null
          id: string
          image_url: string | null
          level: string
          price: number
          slug: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          duration_hours?: number | null
          id?: string
          image_url?: string | null
          level?: string
          price?: number
          slug: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_hours?: number | null
          id?: string
          image_url?: string | null
          level?: string
          price?: number
          slug?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      discussion_posts: {
        Row: {
          content: string
          course_id: string
          created_at: string
          id: string
          is_pinned: boolean | null
          is_resolved: boolean | null
          lesson_id: string | null
          parent_id: string | null
          title: string | null
          updated_at: string
          upvotes: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content: string
          course_id: string
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          lesson_id?: string | null
          parent_id?: string | null
          title?: string | null
          updated_at?: string
          upvotes?: number | null
          user_id: string
        }
        Update: {
          content?: string
          course_id?: string
          created_at?: string
          id?: string
          is_pinned?: boolean | null
          is_resolved?: boolean | null
          lesson_id?: string | null
          parent_id?: string | null
          title?: string | null
          updated_at?: string
          upvotes?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_posts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_posts_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "discussion_posts_parent_id_fkey"
            columns: ["parent_id"]
            isOneToOne: false
            referencedRelation: "discussion_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      discussion_votes: {
        Row: {
          created_at: string
          id: string
          post_id: string
          user_id: string
          vote_type: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          post_id: string
          user_id: string
          vote_type: string
        }
        Update: {
          created_at?: string
          id?: string
          post_id?: string
          user_id?: string
          vote_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "discussion_votes_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "discussion_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          completed_at: string | null
          completed_course_slug: string | null
          course_id: string
          enrolled_at: string
          granted_by_admin: boolean
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          completed_course_slug?: string | null
          course_id: string
          enrolled_at?: string
          granted_by_admin?: boolean
          id?: string
          user_id: string
        }
        Update: {
          completed_at?: string | null
          completed_course_slug?: string | null
          course_id?: string
          enrolled_at?: string
          granted_by_admin?: boolean
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_decks: {
        Row: {
          card_count: number | null
          course_id: string | null
          created_at: string | null
          description: string | null
          id: string
          is_system_generated: boolean | null
          lesson_id: string | null
          title: string
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          card_count?: number | null
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_system_generated?: boolean | null
          lesson_id?: string | null
          title: string
          updated_at?: string | null
          user_id: string
        }
        Update: {
          card_count?: number | null
          course_id?: string | null
          created_at?: string | null
          description?: string | null
          id?: string
          is_system_generated?: boolean | null
          lesson_id?: string | null
          title?: string
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_decks_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcard_decks_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_progress: {
        Row: {
          created_at: string | null
          ease_factor: number | null
          flashcard_id: string | null
          id: string
          interval_days: number | null
          last_review: string | null
          next_review: string | null
          repetitions: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string | null
          ease_factor?: number | null
          flashcard_id?: string | null
          id?: string
          interval_days?: number | null
          last_review?: string | null
          next_review?: string | null
          repetitions?: number | null
          user_id: string
        }
        Update: {
          created_at?: string | null
          ease_factor?: number | null
          flashcard_id?: string | null
          id?: string
          interval_days?: number | null
          last_review?: string | null
          next_review?: string | null
          repetitions?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "flashcard_progress_flashcard_id_fkey"
            columns: ["flashcard_id"]
            isOneToOne: false
            referencedRelation: "flashcards"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcards: {
        Row: {
          back: string
          created_at: string | null
          deck_id: string | null
          front: string
          id: string
          order_index: number | null
        }
        ComputedFields: never
        Insert: {
          back: string
          created_at?: string | null
          deck_id?: string | null
          front: string
          id?: string
          order_index?: number | null
        }
        Update: {
          back?: string
          created_at?: string | null
          deck_id?: string | null
          front?: string
          id?: string
          order_index?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_deck_id_fkey"
            columns: ["deck_id"]
            isOneToOne: false
            referencedRelation: "flashcard_decks"
            referencedColumns: ["id"]
          },
        ]
      }
      interest_registrations: {
        Row: {
          course_id: string | null
          created_at: string
          email: string
          full_name: string | null
          id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string
          email: string
          full_name?: string | null
          id?: string
        }
        Update: {
          course_id?: string | null
          created_at?: string
          email?: string
          full_name?: string | null
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "interest_registrations_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_notes: {
        Row: {
          content: string
          created_at: string
          id: string
          lesson_id: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content?: string
          created_at?: string
          id?: string
          lesson_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          content?: string
          created_at?: string
          id?: string
          lesson_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_notes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed: boolean
          completed_at: string | null
          id: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          completed?: boolean
          completed_at?: string | null
          id?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_resources: {
        Row: {
          created_at: string
          description: string | null
          download_count: number | null
          file_size: number | null
          file_type: string
          file_url: string
          id: string
          is_course_level: boolean | null
          lesson_id: string
          order_index: number
          resource_type: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_type: string
          file_url: string
          id?: string
          is_course_level?: boolean | null
          lesson_id: string
          order_index?: number
          resource_type?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          download_count?: number | null
          file_size?: number | null
          file_type?: string
          file_url?: string
          id?: string
          is_course_level?: boolean | null
          lesson_id?: string
          order_index?: number
          resource_type?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_resources_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      lessons: {
        Row: {
          content: string | null
          course_id: string
          created_at: string
          description: string | null
          duration_minutes: number | null
          id: string
          order_index: number
          title: string
          video_url: string | null
        }
        ComputedFields: never
        Insert: {
          content?: string | null
          course_id: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          order_index?: number
          title: string
          video_url?: string | null
        }
        Update: {
          content?: string | null
          course_id?: string
          created_at?: string
          description?: string | null
          duration_minutes?: number | null
          id?: string
          order_index?: number
          title?: string
          video_url?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lessons_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      marketing_email_consent: {
        Row: {
          created_at: string
          decided_at: string
          opted_in: boolean
          source: string
          unsubscribe_token: string | null
          updated_at: string
          user_id: string
          wording: string
          wording_version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          decided_at?: string
          opted_in?: boolean
          source: string
          unsubscribe_token?: string | null
          updated_at?: string
          user_id: string
          wording: string
          wording_version: string
        }
        Update: {
          created_at?: string
          decided_at?: string
          opted_in?: boolean
          source?: string
          unsubscribe_token?: string | null
          updated_at?: string
          user_id?: string
          wording?: string
          wording_version?: string
        }
        Relationships: []
      }
      marketing_email_consent_events: {
        Row: {
          created_at: string
          id: string
          opted_in: boolean
          source: string
          user_id: string
          wording: string
          wording_version: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          opted_in: boolean
          source: string
          user_id: string
          wording: string
          wording_version: string
        }
        Update: {
          created_at?: string
          id?: string
          opted_in?: boolean
          source?: string
          user_id?: string
          wording?: string
          wording_version?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          course_completion: boolean | null
          created_at: string
          discussion_replies: boolean | null
          enrollment_confirmation: boolean | null
          id: string
          new_content: boolean | null
          progress_reminders: boolean | null
          updated_at: string
          user_id: string
          weekly_digest: boolean | null
        }
        ComputedFields: never
        Insert: {
          course_completion?: boolean | null
          created_at?: string
          discussion_replies?: boolean | null
          enrollment_confirmation?: boolean | null
          id?: string
          new_content?: boolean | null
          progress_reminders?: boolean | null
          updated_at?: string
          user_id: string
          weekly_digest?: boolean | null
        }
        Update: {
          course_completion?: boolean | null
          created_at?: string
          discussion_replies?: boolean | null
          enrollment_confirmation?: boolean | null
          id?: string
          new_content?: boolean | null
          progress_reminders?: boolean | null
          updated_at?: string
          user_id?: string
          weekly_digest?: boolean | null
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          data: Json | null
          id: string
          is_read: boolean
          message: string
          read_at: string | null
          title: string
          type: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message: string
          read_at?: string | null
          title: string
          type?: string
          user_id: string
        }
        Update: {
          created_at?: string
          data?: Json | null
          id?: string
          is_read?: boolean
          message?: string
          read_at?: string | null
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: []
      }
      payment_events: {
        Row: {
          attempts: number
          created_at: string
          environment: string
          event_type: string
          id: string
          last_error: string | null
          payload: Json | null
          processed_at: string | null
          status: string
          stripe_event_id: string
        }
        ComputedFields: never
        Insert: {
          attempts?: number
          created_at?: string
          environment: string
          event_type: string
          id?: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          status?: string
          stripe_event_id: string
        }
        Update: {
          attempts?: number
          created_at?: string
          environment?: string
          event_type?: string
          id?: string
          last_error?: string | null
          payload?: Json | null
          processed_at?: string | null
          status?: string
          stripe_event_id?: string
        }
        Relationships: []
      }
      performance_logs: {
        Row: {
          created_at: string
          duration_ms: number | null
          event_type: string
          id: string
          metadata: Json | null
          path: string | null
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          duration_ms?: number | null
          event_type: string
          id?: string
          metadata?: Json | null
          path?: string | null
          user_id?: string | null
        }
        Update: {
          created_at?: string
          duration_ms?: number | null
          event_type?: string
          id?: string
          metadata?: Json | null
          path?: string | null
          user_id?: string | null
        }
        Relationships: []
      }
      practice_chapter_notes: {
        Row: {
          chapter_title: string
          course_id: string
          source_topic: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          chapter_title: string
          course_id: string
          source_topic: string
          storage_path: string
        }
        Update: {
          chapter_title?: string
          course_id?: string
          source_topic?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "practice_chapter_notes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      profile_access_logs: {
        Row: {
          access_type: string
          accessed_at: string
          accessed_by: string
          id: string
          ip_address: string | null
          profile_user_id: string
          user_agent: string | null
        }
        ComputedFields: never
        Insert: {
          access_type?: string
          accessed_at?: string
          accessed_by: string
          id?: string
          ip_address?: string | null
          profile_user_id: string
          user_agent?: string | null
        }
        Update: {
          access_type?: string
          accessed_at?: string
          accessed_by?: string
          id?: string
          ip_address?: string | null
          profile_user_id?: string
          user_agent?: string | null
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          cima_end_date: string | null
          cima_id: string | null
          cima_start_date: string | null
          created_at: string
          first_name: string | null
          first_sign_in_at: string | null
          full_name: string | null
          id: string
          last_name: string | null
          onboarding_completed: boolean | null
          siebel_id: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          cima_end_date?: string | null
          cima_id?: string | null
          cima_start_date?: string | null
          created_at?: string
          first_name?: string | null
          first_sign_in_at?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          onboarding_completed?: boolean | null
          siebel_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          cima_end_date?: string | null
          cima_id?: string | null
          cima_start_date?: string | null
          created_at?: string
          first_name?: string | null
          first_sign_in_at?: string | null
          full_name?: string | null
          id?: string
          last_name?: string | null
          onboarding_completed?: boolean | null
          siebel_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      quiz_attempts: {
        Row: {
          attempted_at: string
          course_id: string
          focus_violations: number | null
          id: string
          max_score: number
          quiz_id: string | null
          score: number
          time_taken_seconds: number | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          course_id: string
          focus_violations?: number | null
          id?: string
          max_score: number
          quiz_id?: string | null
          score: number
          time_taken_seconds?: number | null
          user_id: string
        }
        Update: {
          attempted_at?: string
          course_id?: string
          focus_violations?: number | null
          id?: string
          max_score?: number
          quiz_id?: string | null
          score?: number
          time_taken_seconds?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "quiz_attempts_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_attempts_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quiz_questions: {
        Row: {
          chapter_notes_path: string | null
          chapter_notes_title: string | null
          correct_answer: number
          correct_answers: number[] | null
          created_at: string
          difficulty_level: string | null
          drag_items: Json | null
          drag_targets: Json | null
          explanation: string | null
          hotspot_regions: Json | null
          id: string
          image_url: string | null
          is_practice_pool: boolean | null
          lesson_id: string | null
          number_answer: number | null
          number_tolerance: number | null
          options: NonNullable<Json>
          order_index: number
          question: string
          question_type: string
          quiz_id: string
          source_topic: string | null
          syllabus_area_index: number | null
          times_correct: number | null
          times_shown: number | null
        }
        ComputedFields: never
        Insert: {
          chapter_notes_path?: string | null
          chapter_notes_title?: string | null
          correct_answer: number
          correct_answers?: number[] | null
          created_at?: string
          difficulty_level?: string | null
          drag_items?: Json | null
          drag_targets?: Json | null
          explanation?: string | null
          hotspot_regions?: Json | null
          id?: string
          image_url?: string | null
          is_practice_pool?: boolean | null
          lesson_id?: string | null
          number_answer?: number | null
          number_tolerance?: number | null
          options?: NonNullable<Json>
          order_index?: number
          question: string
          question_type?: string
          quiz_id: string
          source_topic?: string | null
          syllabus_area_index?: number | null
          times_correct?: number | null
          times_shown?: number | null
        }
        Update: {
          chapter_notes_path?: string | null
          chapter_notes_title?: string | null
          correct_answer?: number
          correct_answers?: number[] | null
          created_at?: string
          difficulty_level?: string | null
          drag_items?: Json | null
          drag_targets?: Json | null
          explanation?: string | null
          hotspot_regions?: Json | null
          id?: string
          image_url?: string | null
          is_practice_pool?: boolean | null
          lesson_id?: string | null
          number_answer?: number | null
          number_tolerance?: number | null
          options?: NonNullable<Json>
          order_index?: number
          question?: string
          question_type?: string
          quiz_id?: string
          source_topic?: string | null
          syllabus_area_index?: number | null
          times_correct?: number | null
          times_shown?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "quiz_questions_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quiz_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "quizzes"
            referencedColumns: ["id"]
          },
        ]
      }
      quizzes: {
        Row: {
          course_id: string
          created_at: string
          description: string | null
          id: string
          lesson_id: string | null
          order_index: number
          quiz_type: string
          title: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          description?: string | null
          id?: string
          lesson_id?: string | null
          order_index?: number
          quiz_type?: string
          title: string
        }
        Update: {
          course_id?: string
          created_at?: string
          description?: string | null
          id?: string
          lesson_id?: string | null
          order_index?: number
          quiz_type?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "quizzes_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "quizzes_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      rate_limits: {
        Row: {
          action_type: string
          created_at: string
          id: string
          request_count: number
          user_id: string
          window_start: string
        }
        ComputedFields: never
        Insert: {
          action_type: string
          created_at?: string
          id?: string
          request_count?: number
          user_id: string
          window_start?: string
        }
        Update: {
          action_type?: string
          created_at?: string
          id?: string
          request_count?: number
          user_id?: string
          window_start?: string
        }
        Relationships: []
      }
      referral_codes: {
        Row: {
          code: string
          created_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          id?: string
          user_id: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      referral_rewards: {
        Row: {
          created_at: string
          description: string | null
          id: string
          referral_id: string
          reward_type: string
          reward_value: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          referral_id: string
          reward_type?: string
          reward_value?: number
          user_id: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          referral_id?: string
          reward_type?: string
          reward_value?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "referral_rewards_referral_id_fkey"
            columns: ["referral_id"]
            isOneToOne: false
            referencedRelation: "referrals"
            referencedColumns: ["id"]
          },
        ]
      }
      referrals: {
        Row: {
          completed_at: string | null
          created_at: string
          id: string
          referred_id: string
          referrer_id: string
          reward_claimed: boolean
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referred_id: string
          referrer_id: string
          reward_claimed?: boolean
          status?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          id?: string
          referred_id?: string
          referrer_id?: string
          reward_claimed?: boolean
          status?: string
        }
        Relationships: []
      }
      site_images: {
        Row: {
          id: string
          image_url: string
          key: string
          updated_at: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          image_url: string
          key: string
          updated_at?: string | null
        }
        Update: {
          id?: string
          image_url?: string
          key?: string
          updated_at?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: string
        }
        Update: {
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string
        }
        Relationships: []
      }
      streak_lesson_credits: {
        Row: {
          credited_at: string
          lesson_id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          credited_at?: string
          lesson_id: string
          user_id: string
        }
        Update: {
          credited_at?: string
          lesson_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "streak_lesson_credits_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      study_goals: {
        Row: {
          actual_minutes: number | null
          completed: boolean | null
          created_at: string | null
          date: string
          id: string
          lessons_completed: Json | null
          lessons_target: Json | null
          plan_id: string | null
          target_minutes: number
        }
        ComputedFields: never
        Insert: {
          actual_minutes?: number | null
          completed?: boolean | null
          created_at?: string | null
          date: string
          id?: string
          lessons_completed?: Json | null
          lessons_target?: Json | null
          plan_id?: string | null
          target_minutes: number
        }
        Update: {
          actual_minutes?: number | null
          completed?: boolean | null
          created_at?: string | null
          date?: string
          id?: string
          lessons_completed?: Json | null
          lessons_target?: Json | null
          plan_id?: string | null
          target_minutes?: number
        }
        Relationships: [
          {
            foreignKeyName: "study_goals_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "study_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      study_plans: {
        Row: {
          course_id: string | null
          created_at: string | null
          exam_date: string
          id: string
          is_active: boolean | null
          target_study_hours_per_week: number | null
          updated_at: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          created_at?: string | null
          exam_date: string
          id?: string
          is_active?: boolean | null
          target_study_hours_per_week?: number | null
          updated_at?: string | null
          user_id: string
        }
        Update: {
          course_id?: string | null
          created_at?: string | null
          exam_date?: string
          id?: string
          is_active?: boolean | null
          target_study_hours_per_week?: number | null
          updated_at?: string | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_plans_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      study_sessions: {
        Row: {
          course_id: string | null
          duration_minutes: number
          ended_at: string | null
          id: string
          started_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          started_at?: string
          user_id: string
        }
        Update: {
          course_id?: string | null
          duration_minutes?: number
          ended_at?: string | null
          id?: string
          started_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "study_sessions_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      subscriptions: {
        Row: {
          cancel_at_period_end: boolean
          created_at: string
          current_period_end: string | null
          current_period_start: string | null
          customer_email: string | null
          environment: string
          id: string
          price_id: string | null
          product_id: string | null
          status: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          customer_email?: string | null
          environment?: string
          id?: string
          price_id?: string | null
          product_id?: string | null
          status?: string
          stripe_customer_id: string
          stripe_subscription_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          cancel_at_period_end?: boolean
          created_at?: string
          current_period_end?: string | null
          current_period_start?: string | null
          customer_email?: string | null
          environment?: string
          id?: string
          price_id?: string | null
          product_id?: string | null
          status?: string
          stripe_customer_id?: string
          stripe_subscription_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      usage_metrics: {
        Row: {
          count: number
          created_at: string
          date: string
          id: string
          metadata: Json | null
          metric_type: string
        }
        ComputedFields: never
        Insert: {
          count?: number
          created_at?: string
          date?: string
          id?: string
          metadata?: Json | null
          metric_type: string
        }
        Update: {
          count?: number
          created_at?: string
          date?: string
          id?: string
          metadata?: Json | null
          metric_type?: string
        }
        Relationships: []
      }
      user_badges: {
        Row: {
          badge_id: string
          earned_at: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          badge_id: string
          earned_at?: string
          id?: string
          user_id: string
        }
        Update: {
          badge_id?: string
          earned_at?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
        ]
      }
      user_lesson_mastery: {
        Row: {
          course_id: string
          created_at: string
          id: string
          last_attempted_at: string | null
          lesson_id: string
          mastery_score: number
          questions_attempted: number
          questions_correct: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          lesson_id: string
          mastery_score?: number
          questions_attempted?: number
          questions_correct?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          lesson_id?: string
          mastery_score?: number
          questions_attempted?: number
          questions_correct?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_lesson_mastery_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_lesson_mastery_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      user_question_attempts: {
        Row: {
          attempted_at: string
          course_id: string
          id: string
          is_correct: boolean
          question_id: string
          syllabus_area_index: number | null
          time_taken_seconds: number | null
          user_id: string
          was_answered: boolean
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string
          course_id: string
          id?: string
          is_correct: boolean
          question_id: string
          syllabus_area_index?: number | null
          time_taken_seconds?: number | null
          user_id: string
          was_answered?: boolean
        }
        Update: {
          attempted_at?: string
          course_id?: string
          id?: string
          is_correct?: boolean
          question_id?: string
          syllabus_area_index?: number | null
          time_taken_seconds?: number | null
          user_id?: string
          was_answered?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "user_question_attempts_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "quiz_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          current_streak: number | null
          id: string
          last_activity_date: string | null
          longest_streak: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          current_streak?: number | null
          id?: string
          last_activity_date?: string | null
          longest_streak?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          current_streak?: number | null
          id?: string
          last_activity_date?: string | null
          longest_streak?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_syllabus_mastery: {
        Row: {
          course_id: string
          created_at: string
          id: string
          last_attempted_at: string | null
          mastery_score: number | null
          questions_attempted: number | null
          questions_correct: number | null
          syllabus_area_index: number
          syllabus_area_title: string | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          mastery_score?: number | null
          questions_attempted?: number | null
          questions_correct?: number | null
          syllabus_area_index: number
          syllabus_area_title?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          mastery_score?: number | null
          questions_attempted?: number | null
          questions_correct?: number | null
          syllabus_area_index?: number
          syllabus_area_title?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_topic_mastery: {
        Row: {
          course_id: string
          created_at: string
          id: string
          last_attempted_at: string | null
          mastery_score: number
          questions_attempted: number
          questions_correct: number
          source_topic: string
          syllabus_area_index: number | null
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          course_id: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          mastery_score?: number
          questions_attempted?: number
          questions_correct?: number
          source_topic: string
          syllabus_area_index?: number | null
          updated_at?: string
          user_id: string
        }
        Update: {
          course_id?: string
          created_at?: string
          id?: string
          last_attempted_at?: string | null
          mastery_score?: number
          questions_attempted?: number
          questions_correct?: number
          source_topic?: string
          syllabus_area_index?: number | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_topic_mastery_course_id_fkey"
            columns: ["course_id"]
            isOneToOne: false
            referencedRelation: "courses"
            referencedColumns: ["id"]
          },
        ]
      }
      video_progress: {
        Row: {
          completed: boolean
          created_at: string
          duration_seconds: number
          id: string
          lesson_id: string
          progress_seconds: number
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          completed?: boolean
          created_at?: string
          duration_seconds?: number
          id?: string
          lesson_id: string
          progress_seconds?: number
          updated_at?: string
          user_id: string
        }
        Update: {
          completed?: boolean
          created_at?: string
          duration_seconds?: number
          id?: string
          lesson_id?: string
          progress_seconds?: number
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "video_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "lessons"
            referencedColumns: ["id"]
          },
        ]
      }
      visitor_snapshots: {
        Row: {
          id: string
          recorded_at: string
          user_count: number
          visitor_count: number
        }
        ComputedFields: never
        Insert: {
          id?: string
          recorded_at?: string
          user_count?: number
          visitor_count?: number
        }
        Update: {
          id?: string
          recorded_at?: string
          user_count?: number
          visitor_count?: number
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      active_payments_environment: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      apply_referral_code: {
        Args: { p_code: string; p_referred_id: string }
        Returns: Json
      }
      award_course_completion: {
        Args: { p_course_id: string }
        Returns: string
      }
      broadcast_notification: {
        Args: {
          p_data?: Json
          p_message: string
          p_title: string
          p_type?: string
        }
        Returns: number
      }
      broadcast_notification_targeted: {
        Args: {
          p_audience?: string
          p_course_ids?: string[]
          p_data?: Json
          p_message: string
          p_role?: Database["public"]["Enums"]["app_role"]
          p_title: string
          p_type?: string
        }
        Returns: number
      }
      can_read_practice_notes: {
        Args: { p_object_name: string }
        Returns: boolean
      }
      can_send_marketing_email: {
        Args: { p_user_id: string }
        Returns: boolean
      }
      check_rate_limit: {
        Args: {
          p_action_type: string
          p_max_per_hour?: number
          p_max_per_minute?: number
          p_user_id: string
        }
        Returns: Json
      }
      claim_guest_membership: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      claim_guest_purchases: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      claim_payment_event: {
        Args: {
          p_environment: string
          p_event_id: string
          p_event_type: string
          p_payload?: Json
        }
        Returns: boolean
      }
      cleanup_rate_limits: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      complete_payment_event: {
        Args: { p_event_id: string }
        Returns: undefined
      }
      complete_referral: { Args: { p_referred_id: string }; Returns: Json }
      evaluate_course_readiness: {
        Args: {
          p_is_case_study: boolean
          p_lesson_records: number
          p_questions: number
          p_taught_lessons: number
          p_usable_mocks: number
        }
        Returns: boolean
      }
      evaluate_my_badges: { Args: Record<PropertyKey, never>; Returns: number }
      fail_payment_event: {
        Args: { p_error: string; p_event_id: string }
        Returns: undefined
      }
      find_user_id_by_email: { Args: { p_email: string }; Returns: string }
      fulfill_course_purchase: {
        Args: {
          p_bundle_label: string
          p_course_ids: string[]
          p_currency: string
          p_customer_id: string
          p_email: string
          p_environment: string
          p_grant_access: boolean
          p_order_total: number
          p_payment_intent_id: string
          p_price_id: string
          p_session_id: string
          p_user_id: string
        }
        Returns: number
      }
      generate_referral_code: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      get_adaptive_practice_questions: {
        Args: {
          p_count?: number
          p_course_id: string
          p_difficulty_level?: string
          p_syllabus_area_index?: number
        }
        Returns: {
          difficulty_level: string
          drag_items: Json
          drag_targets: Json
          hotspot_regions: Json
          id: string
          image_url: string
          options: Json
          question: string
          question_type: string
          quiz_id: string
          syllabus_area_index: number
        }[]
      }
      get_admin_dashboard_stats: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_course_content_status: {
        Args: Record<PropertyKey, never>
        Returns: {
          blocked_reason: string
          course_id: string
          downloads: number
          editorially_approved: boolean
          is_case_study: boolean
          is_free: boolean
          lesson_records: number
          mock_exams: number
          on_sale: boolean
          placeholder_downloads: number
          prerequisites_met: boolean
          questions: number
          substantive_lessons: number
          taught_lessons: number
          usable_mocks: number
          videos: number
        }[]
      }
      get_course_curriculum: {
        Args: { p_course_id: string }
        Returns: {
          course_id: string
          description: string
          duration_minutes: number
          has_video: boolean
          id: string
          order_index: number
          title: string
        }[]
      }
      get_or_create_referral_code: {
        Args: { p_user_id: string }
        Returns: string
      }
      get_platform_analytics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_practice_pool_stats: {
        Args: { p_course_id: string }
        Returns: {
          difficulty_level: string
          question_count: number
          syllabus_area_index: number
        }[]
      }
      get_practice_question_lesson: {
        Args: { p_question_id: string }
        Returns: {
          is_direct: boolean
          lesson_id: string
          lesson_title: string
        }[]
      }
      get_practice_question_notes: {
        Args: { p_question_id: string }
        Returns: {
          chapter_title: string
          storage_path: string
        }[]
      }
      get_practice_session_focus: {
        Args: {
          p_count?: number
          p_course_id: string
          p_difficulty_level?: string
          p_syllabus_area_index?: number
        }
        Returns: {
          allocation: number
          distinct_answered: number
          mastery_score: number
          pool_count: number
          session_mode: string
          syllabus_area_index: number
          weight: number
        }[]
      }
      get_quiz_question_counts: {
        Args: { p_quiz_ids: string[] }
        Returns: {
          question_count: number
          quiz_id: string
        }[]
      }
      get_quiz_questions: {
        Args: { _quiz_id: string }
        Returns: {
          correct_answer: number
          correct_answers: number[]
          created_at: string
          difficulty_level: string
          drag_items: Json
          drag_targets: Json
          explanation: string
          hotspot_regions: Json
          id: string
          image_url: string
          number_answer: number
          number_tolerance: number
          options: Json
          order_index: number
          question: string
          question_type: string
          quiz_id: string
          syllabus_area_index: number
        }[]
      }
      get_my_marketing_email_consent: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      get_referral_stats: { Args: { p_user_id: string }; Returns: Json }
      get_user_profile_with_audit: {
        Args: { p_user_id: string }
        Returns: {
          avatar_url: string
          cima_end_date: string
          cima_id: string
          cima_start_date: string
          created_at: string
          first_name: string
          full_name: string
          id: string
          last_name: string
          updated_at: string
          user_id: string
        }[]
      }
      has_attempted_quiz: {
        Args: { _quiz_id: string; _user_id: string }
        Returns: boolean
      }
      has_course_access: {
        Args: { _course_id: string; _user_id: string }
        Returns: boolean
      }
      has_paid_entitlement: {
        Args: { _course_id: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_free_course: { Args: { _course_id: string }; Returns: boolean }
      is_master_admin: { Args: { _user_id: string }; Returns: boolean }
      lesson_is_taught: {
        Args: { p_content: string; p_video_url: string }
        Returns: boolean
      }
      log_profile_access: {
        Args: { p_access_type?: string; p_profile_user_id: string }
        Returns: undefined
      }
      marketing_consent_wording: {
        Args: { p_version: string }
        Returns: string
      }
      marketing_unsubscribe_token_for_user: {
        Args: { p_user_id: string }
        Returns: string
      }
      practice_area_mastery: {
        Args: { p_course_id: string; p_user_id: string }
        Returns: {
          answered_attempts: number
          correct_attempts: number
          distinct_questions: number
          last_attempted_at: string
          mastery_score: number
          syllabus_area_index: number
        }[]
      }
      practice_area_weight: {
        Args: { p_distinct_answered: number; p_mastery: number }
        Returns: number
      }
      practice_lesson_mastery: {
        Args: { p_course_id: string; p_user_id: string }
        Returns: {
          answered_attempts: number
          correct_attempts: number
          distinct_questions: number
          last_attempted_at: string
          lesson_id: string
          mastery_score: number
        }[]
      }
      practice_review_tier: {
        Args: { p_last_at: string; p_last_correct: boolean; p_now: string }
        Returns: number
      }
      practice_session_plan: {
        Args: {
          p_count: number
          p_course_id: string
          p_difficulty_level: string
          p_syllabus_area_index: number
          p_user_id: string
        }
        Returns: {
          allocation: number
          area_key: number
          distinct_answered: number
          mastery_score: number
          pool_count: number
          session_mode: string
          weight: number
        }[]
      }
      practice_topic_mastery: {
        Args: { p_course_id: string; p_user_id: string }
        Returns: {
          answered_attempts: number
          correct_attempts: number
          distinct_questions: number
          last_attempted_at: string
          mastery_score: number
          source_topic: string
          syllabus_area_index: number
        }[]
      }
      quiz_attempt_passed: {
        Args: {
          p_course_slug: string
          p_max_score: number
          p_quiz_type: string
          p_score: number
        }
        Returns: boolean
      }
      record_marketing_email_consent: {
        Args: {
          p_opted_in: boolean
          p_source: string
          p_wording_version: string
        }
        Returns: Json
      }
      record_practice_answer: {
        Args: {
          p_area_title?: string
          p_course_id: string
          p_is_correct: boolean
          p_lesson_id: string
          p_question_id: string
          p_syllabus_area_index: number
          p_time_taken_seconds?: number
          p_user_id: string
        }
        Returns: string
      }
      record_quiz_submission_details: {
        Args: {
          p_course_id: string
          p_outcomes: Json
          p_quiz_id: string
          p_time_taken_seconds: number
          p_user_id: string
        }
        Returns: number
      }
      record_study_day: { Args: { p_user_id: string }; Returns: undefined }
      refresh_practice_mastery: {
        Args: {
          p_area_indexes: number[]
          p_area_title?: string
          p_course_id: string
          p_lesson_ids: string[]
          p_user_id: string
        }
        Returns: undefined
      }
      restore_purchase_access: {
        Args: {
          p_environment: string
          p_payment_intent_id?: string
          p_session_id?: string
        }
        Returns: number
      }
      revoke_purchase_access: {
        Args: {
          p_environment: string
          p_new_status: string
          p_payment_intent_id?: string
          p_session_id?: string
        }
        Returns: number
      }
      shuffle_and_strip_drag_items: { Args: { p_items: Json }; Returns: Json }
      smoothed_mastery: {
        Args: {
          p_all_correct: number
          p_all_total: number
          p_recent_correct: number
          p_recent_total: number
        }
        Returns: number
      }
      strip_drag_item_answers: { Args: { p_items: Json }; Returns: Json }
      strip_hotspot_answers: { Args: { p_regions: Json }; Returns: Json }
      unsubscribe_marketing_email: {
        Args: { p_token: string }
        Returns: Json
      }
      update_syllabus_mastery: {
        Args: {
          p_course_id: string
          p_is_correct: boolean
          p_syllabus_area_index: number
          p_syllabus_area_title: string
          p_user_id: string
        }
        Returns: undefined
      }
      verify_certificate: {
        Args: { p_certificate_number: string }
        Returns: {
          certificate_number: string
          course_title: string
          holder_name: string
          issued_at: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "user" | "master_admin"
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
      app_role: ["admin", "user", "master_admin"],
    },
  },
} as const
