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
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      appointments: {
        Row: {
          appointment_date: string
          client_email: string | null
          client_id: string | null
          client_name: string
          client_phone: string | null
          created_at: string
          end_time: string
          id: string
          meeting_link: string | null
          notes: string | null
          start_time: string
          status: Database["public"]["Enums"]["appointment_status"]
          type: Database["public"]["Enums"]["appointment_type"]
          updated_at: string
        }
        Insert: {
          appointment_date: string
          client_email?: string | null
          client_id?: string | null
          client_name: string
          client_phone?: string | null
          created_at?: string
          end_time: string
          id?: string
          meeting_link?: string | null
          notes?: string | null
          start_time: string
          status?: Database["public"]["Enums"]["appointment_status"]
          type?: Database["public"]["Enums"]["appointment_type"]
          updated_at?: string
        }
        Update: {
          appointment_date?: string
          client_email?: string | null
          client_id?: string | null
          client_name?: string
          client_phone?: string | null
          created_at?: string
          end_time?: string
          id?: string
          meeting_link?: string | null
          notes?: string | null
          start_time?: string
          status?: Database["public"]["Enums"]["appointment_status"]
          type?: Database["public"]["Enums"]["appointment_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "appointments_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      assessment_submissions: {
        Row: {
          activity_level: string | null
          age: number | null
          allergies: string[] | null
          created_at: string
          email: string
          full_name: string
          gender: Database["public"]["Enums"]["gender_type"] | null
          goal: string | null
          health_conditions: string[] | null
          height_cm: number | null
          id: string
          ip_address: string | null
          is_read: boolean
          kvkk_consent: boolean
          notes: string | null
          phone: string | null
          status: string
          updated_at: string
          weight_kg: number | null
        }
        Insert: {
          activity_level?: string | null
          age?: number | null
          allergies?: string[] | null
          created_at?: string
          email: string
          full_name: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          ip_address?: string | null
          is_read?: boolean
          kvkk_consent?: boolean
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Update: {
          activity_level?: string | null
          age?: number | null
          allergies?: string[] | null
          created_at?: string
          email?: string
          full_name?: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          ip_address?: string | null
          is_read?: boolean
          kvkk_consent?: boolean
          notes?: string | null
          phone?: string | null
          status?: string
          updated_at?: string
          weight_kg?: number | null
        }
        Relationships: []
      }
      availability: {
        Row: {
          created_at: string
          day_of_week: number
          end_time: string
          id: string
          is_active: boolean
          start_time: string
        }
        Insert: {
          created_at?: string
          day_of_week: number
          end_time: string
          id?: string
          is_active?: boolean
          start_time: string
        }
        Update: {
          created_at?: string
          day_of_week?: number
          end_time?: string
          id?: string
          is_active?: boolean
          start_time?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          code: string
          created_at: string
          criteria: Json
          description: string | null
          display_order: number
          icon: string | null
          id: string
          is_active: boolean
          name: string
        }
        Insert: {
          code: string
          created_at?: string
          criteria?: Json
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name: string
        }
        Update: {
          code?: string
          created_at?: string
          criteria?: Json
          description?: string | null
          display_order?: number
          icon?: string | null
          id?: string
          is_active?: boolean
          name?: string
        }
        Relationships: []
      }
      blog_posts: {
        Row: {
          author_id: string | null
          category: string | null
          content: string
          cover_image_url: string | null
          created_at: string
          excerpt: string | null
          id: string
          meta_description: string | null
          meta_title: string | null
          published_at: string | null
          reading_time: number | null
          slug: string
          status: Database["public"]["Enums"]["post_status"]
          tags: string[] | null
          title: string
          updated_at: string
          view_count: number
        }
        Insert: {
          author_id?: string | null
          category?: string | null
          content: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          reading_time?: number | null
          slug: string
          status?: Database["public"]["Enums"]["post_status"]
          tags?: string[] | null
          title: string
          updated_at?: string
          view_count?: number
        }
        Update: {
          author_id?: string | null
          category?: string | null
          content?: string
          cover_image_url?: string | null
          created_at?: string
          excerpt?: string | null
          id?: string
          meta_description?: string | null
          meta_title?: string | null
          published_at?: string | null
          reading_time?: number | null
          slug?: string
          status?: Database["public"]["Enums"]["post_status"]
          tags?: string[] | null
          title?: string
          updated_at?: string
          view_count?: number
        }
        Relationships: []
      }
      certificates: {
        Row: {
          created_at: string
          description: string | null
          display_order: number
          id: string
          image_url: string | null
          institution: string | null
          is_visible: boolean
          name: string
          updated_at: string
          year: number | null
        }
        Insert: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          institution?: string | null
          is_visible?: boolean
          name: string
          updated_at?: string
          year?: number | null
        }
        Update: {
          created_at?: string
          description?: string | null
          display_order?: number
          id?: string
          image_url?: string | null
          institution?: string | null
          is_visible?: boolean
          name?: string
          updated_at?: string
          year?: number | null
        }
        Relationships: []
      }
      client_files: {
        Row: {
          client_id: string
          description: string | null
          file_name: string
          file_path: string
          file_type: string | null
          id: string
          uploaded_at: string
        }
        Insert: {
          client_id: string
          description?: string | null
          file_name: string
          file_path: string
          file_type?: string | null
          id?: string
          uploaded_at?: string
        }
        Update: {
          client_id?: string
          description?: string | null
          file_name?: string
          file_path?: string
          file_type?: string | null
          id?: string
          uploaded_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "client_files_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      clients: {
        Row: {
          activity_level: string | null
          allergies: string[] | null
          birth_date: string | null
          created_at: string
          dietary_preferences: string[] | null
          email: string | null
          full_name: string
          gender: Database["public"]["Enums"]["gender_type"] | null
          goal: string | null
          health_conditions: string[] | null
          height_cm: number | null
          id: string
          is_active: boolean
          medications: string | null
          notes: string | null
          phone: string | null
          updated_at: string
          user_id: string | null
        }
        Insert: {
          activity_level?: string | null
          allergies?: string[] | null
          birth_date?: string | null
          created_at?: string
          dietary_preferences?: string[] | null
          email?: string | null
          full_name: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          is_active?: boolean
          medications?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          activity_level?: string | null
          allergies?: string[] | null
          birth_date?: string | null
          created_at?: string
          dietary_preferences?: string[] | null
          email?: string | null
          full_name?: string
          gender?: Database["public"]["Enums"]["gender_type"] | null
          goal?: string | null
          health_conditions?: string[] | null
          height_cm?: number | null
          id?: string
          is_active?: boolean
          medications?: string | null
          notes?: string | null
          phone?: string | null
          updated_at?: string
          user_id?: string | null
        }
        Relationships: []
      }
      contact_submissions: {
        Row: {
          created_at: string
          email: string
          full_name: string
          id: string
          ip_address: string | null
          is_read: boolean
          kvkk_consent: boolean
          message: string
          phone: string | null
          subject: string | null
        }
        Insert: {
          created_at?: string
          email: string
          full_name: string
          id?: string
          ip_address?: string | null
          is_read?: boolean
          kvkk_consent?: boolean
          message: string
          phone?: string | null
          subject?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          full_name?: string
          id?: string
          ip_address?: string | null
          is_read?: boolean
          kvkk_consent?: boolean
          message?: string
          phone?: string | null
          subject?: string | null
        }
        Relationships: []
      }
      cookie_consents: {
        Row: {
          analytics: boolean
          created_at: string
          id: string
          ip_address: string | null
          marketing: boolean
          necessary: boolean
          session_id: string | null
          user_agent: string | null
        }
        Insert: {
          analytics?: boolean
          created_at?: string
          id?: string
          ip_address?: string | null
          marketing?: boolean
          necessary?: boolean
          session_id?: string | null
          user_agent?: string | null
        }
        Update: {
          analytics?: boolean
          created_at?: string
          id?: string
          ip_address?: string | null
          marketing?: boolean
          necessary?: boolean
          session_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      daily_compliance_summary: {
        Row: {
          client_id: string
          compliance_pct: number | null
          created_at: string
          deviation_kcal: number | null
          engagement_status: string
          id: string
          meals_deviated: number
          meals_followed: number
          meals_logged: number
          meals_skipped: number
          meals_total: number
          plan_id: string | null
          silent_days_streak: number
          streak_day_number: number
          summary_date: string
          total_actual_kcal: number | null
          total_planned_kcal: number | null
          updated_at: string
        }
        Insert: {
          client_id: string
          compliance_pct?: number | null
          created_at?: string
          deviation_kcal?: number | null
          engagement_status?: string
          id?: string
          meals_deviated?: number
          meals_followed?: number
          meals_logged?: number
          meals_skipped?: number
          meals_total?: number
          plan_id?: string | null
          silent_days_streak?: number
          streak_day_number?: number
          summary_date: string
          total_actual_kcal?: number | null
          total_planned_kcal?: number | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          compliance_pct?: number | null
          created_at?: string
          deviation_kcal?: number | null
          engagement_status?: string
          id?: string
          meals_deviated?: number
          meals_followed?: number
          meals_logged?: number
          meals_skipped?: number
          meals_total?: number
          plan_id?: string | null
          silent_days_streak?: number
          streak_day_number?: number
          summary_date?: string
          total_actual_kcal?: number | null
          total_planned_kcal?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_compliance_summary_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_compliance_summary_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "diet_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      daily_meal_schedule: {
        Row: {
          actual_carbs_g: number | null
          actual_fat_g: number | null
          actual_kcal: number | null
          actual_protein_g: number | null
          adaptation_reason: string | null
          adapted: boolean
          adapted_from_kcal: number | null
          client_id: string
          created_at: string
          food_log_id: string | null
          id: string
          meal_index: number
          meal_type: Database["public"]["Enums"]["meal_type"]
          plan_id: string
          planned_carbs_g: number | null
          planned_fat_g: number | null
          planned_kcal: number | null
          planned_name: string | null
          planned_protein_g: number | null
          schedule_date: string
          status: string
          updated_at: string
        }
        Insert: {
          actual_carbs_g?: number | null
          actual_fat_g?: number | null
          actual_kcal?: number | null
          actual_protein_g?: number | null
          adaptation_reason?: string | null
          adapted?: boolean
          adapted_from_kcal?: number | null
          client_id: string
          created_at?: string
          food_log_id?: string | null
          id?: string
          meal_index: number
          meal_type: Database["public"]["Enums"]["meal_type"]
          plan_id: string
          planned_carbs_g?: number | null
          planned_fat_g?: number | null
          planned_kcal?: number | null
          planned_name?: string | null
          planned_protein_g?: number | null
          schedule_date: string
          status?: string
          updated_at?: string
        }
        Update: {
          actual_carbs_g?: number | null
          actual_fat_g?: number | null
          actual_kcal?: number | null
          actual_protein_g?: number | null
          adaptation_reason?: string | null
          adapted?: boolean
          adapted_from_kcal?: number | null
          client_id?: string
          created_at?: string
          food_log_id?: string | null
          id?: string
          meal_index?: number
          meal_type?: Database["public"]["Enums"]["meal_type"]
          plan_id?: string
          planned_carbs_g?: number | null
          planned_fat_g?: number | null
          planned_kcal?: number | null
          planned_name?: string | null
          planned_protein_g?: number | null
          schedule_date?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "daily_meal_schedule_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "daily_meal_schedule_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "diet_plans"
            referencedColumns: ["id"]
          },
        ]
      }
      diet_methods: {
        Row: {
          ai_prompt_template: string | null
          category: string
          code: string
          contraindications: string[] | null
          created_at: string
          default_macros: Json
          description: string | null
          display_order: number
          educational_content: string | null
          evidence_level: string | null
          id: string
          is_active: boolean
          meal_pattern: Json
          medical_review_required: boolean
          monitoring_metrics: string[] | null
          name: string
          phases: string[] | null
          restrictions: Json
          short_description: string | null
          updated_at: string
        }
        Insert: {
          ai_prompt_template?: string | null
          category?: string
          code: string
          contraindications?: string[] | null
          created_at?: string
          default_macros?: Json
          description?: string | null
          display_order?: number
          educational_content?: string | null
          evidence_level?: string | null
          id?: string
          is_active?: boolean
          meal_pattern?: Json
          medical_review_required?: boolean
          monitoring_metrics?: string[] | null
          name: string
          phases?: string[] | null
          restrictions?: Json
          short_description?: string | null
          updated_at?: string
        }
        Update: {
          ai_prompt_template?: string | null
          category?: string
          code?: string
          contraindications?: string[] | null
          created_at?: string
          default_macros?: Json
          description?: string | null
          display_order?: number
          educational_content?: string | null
          evidence_level?: string | null
          id?: string
          is_active?: boolean
          meal_pattern?: Json
          medical_review_required?: boolean
          monitoring_metrics?: string[] | null
          name?: string
          phases?: string[] | null
          restrictions?: Json
          short_description?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      diet_plans: {
        Row: {
          adaptive_enabled: boolean
          ai_generated: boolean
          carbs_g: number | null
          client_id: string
          created_at: string
          daily_calorie_target: number | null
          description: string | null
          end_date: string | null
          fat_g: number | null
          id: string
          is_active: boolean
          medical_review_required: boolean
          method_customizations: Json
          method_id: string | null
          phase: string | null
          plan_data: Json
          protein_g: number | null
          start_date: string | null
          status: Database["public"]["Enums"]["diet_plan_status"]
          title: string
          updated_at: string
          weekly_adaptive_enabled: boolean
        }
        Insert: {
          adaptive_enabled?: boolean
          ai_generated?: boolean
          carbs_g?: number | null
          client_id: string
          created_at?: string
          daily_calorie_target?: number | null
          description?: string | null
          end_date?: string | null
          fat_g?: number | null
          id?: string
          is_active?: boolean
          medical_review_required?: boolean
          method_customizations?: Json
          method_id?: string | null
          phase?: string | null
          plan_data?: Json
          protein_g?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["diet_plan_status"]
          title: string
          updated_at?: string
          weekly_adaptive_enabled?: boolean
        }
        Update: {
          adaptive_enabled?: boolean
          ai_generated?: boolean
          carbs_g?: number | null
          client_id?: string
          created_at?: string
          daily_calorie_target?: number | null
          description?: string | null
          end_date?: string | null
          fat_g?: number | null
          id?: string
          is_active?: boolean
          medical_review_required?: boolean
          method_customizations?: Json
          method_id?: string | null
          phase?: string | null
          plan_data?: Json
          protein_g?: number | null
          start_date?: string | null
          status?: Database["public"]["Enums"]["diet_plan_status"]
          title?: string
          updated_at?: string
          weekly_adaptive_enabled?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "diet_plans_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "diet_plans_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "diet_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      food_logs: {
        Row: {
          ai_analyzed: boolean
          ai_confidence: number | null
          calories: number | null
          carbs_g: number | null
          client_id: string
          created_at: string
          description: string | null
          dietitian_comment: string | null
          dietitian_commented_at: string | null
          fat_g: number | null
          id: string
          log_date: string
          meal_type: Database["public"]["Enums"]["meal_type"]
          photo_url: string | null
          protein_g: number | null
          schedule_id: string | null
          updated_at: string
        }
        Insert: {
          ai_analyzed?: boolean
          ai_confidence?: number | null
          calories?: number | null
          carbs_g?: number | null
          client_id: string
          created_at?: string
          description?: string | null
          dietitian_comment?: string | null
          dietitian_commented_at?: string | null
          fat_g?: number | null
          id?: string
          log_date?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          photo_url?: string | null
          protein_g?: number | null
          schedule_id?: string | null
          updated_at?: string
        }
        Update: {
          ai_analyzed?: boolean
          ai_confidence?: number | null
          calories?: number | null
          carbs_g?: number | null
          client_id?: string
          created_at?: string
          description?: string | null
          dietitian_comment?: string | null
          dietitian_commented_at?: string | null
          fat_g?: number | null
          id?: string
          log_date?: string
          meal_type?: Database["public"]["Enums"]["meal_type"]
          photo_url?: string | null
          protein_g?: number | null
          schedule_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "food_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "food_logs_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "daily_meal_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          achieved_at: string | null
          client_id: string
          created_at: string
          description: string | null
          goal_type: Database["public"]["Enums"]["goal_type"]
          id: string
          start_date: string
          start_value: number | null
          status: Database["public"]["Enums"]["goal_status"]
          target_date: string | null
          target_value: number | null
          title: string
          unit: string | null
          updated_at: string
        }
        Insert: {
          achieved_at?: string | null
          client_id: string
          created_at?: string
          description?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"]
          id?: string
          start_date?: string
          start_value?: number | null
          status?: Database["public"]["Enums"]["goal_status"]
          target_date?: string | null
          target_value?: number | null
          title: string
          unit?: string | null
          updated_at?: string
        }
        Update: {
          achieved_at?: string | null
          client_id?: string
          created_at?: string
          description?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"]
          id?: string
          start_date?: string
          start_value?: number | null
          status?: Database["public"]["Enums"]["goal_status"]
          target_date?: string | null
          target_value?: number | null
          title?: string
          unit?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "goals_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      kvkk_consents: {
        Row: {
          consent_text_version: string
          consent_type: string
          created_at: string
          email: string | null
          full_name: string | null
          granted: boolean
          id: string
          ip_address: string | null
          related_entity: string | null
          related_id: string | null
          user_agent: string | null
        }
        Insert: {
          consent_text_version?: string
          consent_type: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          granted?: boolean
          id?: string
          ip_address?: string | null
          related_entity?: string | null
          related_id?: string | null
          user_agent?: string | null
        }
        Update: {
          consent_text_version?: string
          consent_type?: string
          created_at?: string
          email?: string | null
          full_name?: string | null
          granted?: boolean
          id?: string
          ip_address?: string | null
          related_entity?: string | null
          related_id?: string | null
          user_agent?: string | null
        }
        Relationships: []
      }
      meal_compliance_events: {
        Row: {
          client_id: string
          created_at: string
          deviation_kcal: number | null
          event_type: string
          id: string
          notes: string | null
          schedule_id: string | null
        }
        Insert: {
          client_id: string
          created_at?: string
          deviation_kcal?: number | null
          event_type: string
          id?: string
          notes?: string | null
          schedule_id?: string | null
        }
        Update: {
          client_id?: string
          created_at?: string
          deviation_kcal?: number | null
          event_type?: string
          id?: string
          notes?: string | null
          schedule_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "meal_compliance_events_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "meal_compliance_events_schedule_id_fkey"
            columns: ["schedule_id"]
            isOneToOne: false
            referencedRelation: "daily_meal_schedule"
            referencedColumns: ["id"]
          },
        ]
      }
      measurements: {
        Row: {
          arm_cm: number | null
          bmi: number | null
          body_fat_pct: number | null
          chest_cm: number | null
          client_id: string
          created_at: string
          hip_cm: number | null
          id: string
          measured_at: string
          muscle_mass_kg: number | null
          notes: string | null
          thigh_cm: number | null
          waist_cm: number | null
          weight_kg: number | null
        }
        Insert: {
          arm_cm?: number | null
          bmi?: number | null
          body_fat_pct?: number | null
          chest_cm?: number | null
          client_id: string
          created_at?: string
          hip_cm?: number | null
          id?: string
          measured_at?: string
          muscle_mass_kg?: number | null
          notes?: string | null
          thigh_cm?: number | null
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Update: {
          arm_cm?: number | null
          bmi?: number | null
          body_fat_pct?: number | null
          chest_cm?: number | null
          client_id?: string
          created_at?: string
          hip_cm?: number | null
          id?: string
          measured_at?: string
          muscle_mass_kg?: number | null
          notes?: string | null
          thigh_cm?: number | null
          waist_cm?: number | null
          weight_kg?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "measurements_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      messages: {
        Row: {
          attachment_type: string | null
          attachment_url: string | null
          client_id: string
          content: string
          created_at: string
          id: string
          read_at: string | null
          sender_id: string
          sender_role: string
        }
        Insert: {
          attachment_type?: string | null
          attachment_url?: string | null
          client_id: string
          content: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id: string
          sender_role: string
        }
        Update: {
          attachment_type?: string | null
          attachment_url?: string | null
          client_id?: string
          content?: string
          created_at?: string
          id?: string
          read_at?: string | null
          sender_id?: string
          sender_role?: string
        }
        Relationships: [
          {
            foreignKeyName: "messages_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_log: {
        Row: {
          body: string | null
          created_at: string
          endpoint_count: number
          error_message: string | null
          id: string
          notification_type: string
          status: string
          title: string
          url: string | null
          user_id: string
        }
        Insert: {
          body?: string | null
          created_at?: string
          endpoint_count?: number
          error_message?: string | null
          id?: string
          notification_type: string
          status?: string
          title: string
          url?: string | null
          user_id: string
        }
        Update: {
          body?: string | null
          created_at?: string
          endpoint_count?: number
          error_message?: string | null
          id?: string
          notification_type?: string
          status?: string
          title?: string
          url?: string | null
          user_id?: string
        }
        Relationships: []
      }
      notification_preferences: {
        Row: {
          appointment_reminders: boolean
          created_at: string
          id: string
          meal_reminders: boolean
          motivational: boolean
          new_messages: boolean
          quiet_hours_end: string | null
          quiet_hours_start: string | null
          updated_at: string
          user_id: string
          weekly_summary: boolean
        }
        Insert: {
          appointment_reminders?: boolean
          created_at?: string
          id?: string
          meal_reminders?: boolean
          motivational?: boolean
          new_messages?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string
          user_id: string
          weekly_summary?: boolean
        }
        Update: {
          appointment_reminders?: boolean
          created_at?: string
          id?: string
          meal_reminders?: boolean
          motivational?: boolean
          new_messages?: boolean
          quiet_hours_end?: string | null
          quiet_hours_start?: string | null
          updated_at?: string
          user_id?: string
          weekly_summary?: boolean
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          phone: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          phone?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          last_used_at: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          last_used_at?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          last_used_at?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      recipes: {
        Row: {
          ai_generated: boolean
          author_id: string | null
          calories_per_serving: number | null
          carbs_g: number | null
          category: string | null
          cook_time_min: number | null
          created_at: string
          description: string | null
          fat_g: number | null
          id: string
          image_url: string | null
          ingredients: Json
          instructions: string | null
          is_public: boolean
          name: string
          prep_time_min: number | null
          protein_g: number | null
          servings: number | null
          tags: string[] | null
          updated_at: string
        }
        Insert: {
          ai_generated?: boolean
          author_id?: string | null
          calories_per_serving?: number | null
          carbs_g?: number | null
          category?: string | null
          cook_time_min?: number | null
          created_at?: string
          description?: string | null
          fat_g?: number | null
          id?: string
          image_url?: string | null
          ingredients?: Json
          instructions?: string | null
          is_public?: boolean
          name: string
          prep_time_min?: number | null
          protein_g?: number | null
          servings?: number | null
          tags?: string[] | null
          updated_at?: string
        }
        Update: {
          ai_generated?: boolean
          author_id?: string | null
          calories_per_serving?: number | null
          carbs_g?: number | null
          category?: string | null
          cook_time_min?: number | null
          created_at?: string
          description?: string | null
          fat_g?: number | null
          id?: string
          image_url?: string | null
          ingredients?: Json
          instructions?: string | null
          is_public?: boolean
          name?: string
          prep_time_min?: number | null
          protein_g?: number | null
          servings?: number | null
          tags?: string[] | null
          updated_at?: string
        }
        Relationships: []
      }
      session_notes: {
        Row: {
          client_id: string
          content: string
          created_at: string
          id: string
          is_private: boolean
          session_date: string
          title: string | null
          updated_at: string
        }
        Insert: {
          client_id: string
          content: string
          created_at?: string
          id?: string
          is_private?: boolean
          session_date?: string
          title?: string | null
          updated_at?: string
        }
        Update: {
          client_id?: string
          content?: string
          created_at?: string
          id?: string
          is_private?: boolean
          session_date?: string
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "session_notes_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      site_settings: {
        Row: {
          about_image_url: string | null
          about_text: string | null
          active_theme: string
          address: string | null
          cookie_text: string | null
          created_at: string
          email: string | null
          facebook: string | null
          google_analytics_id: string | null
          hero_image_url: string | null
          id: string
          instagram: string | null
          kvkk_text: string | null
          linkedin: string | null
          logo_url: string | null
          meta_description: string | null
          meta_title: string | null
          phone: string | null
          site_name: string
          tagline: string | null
          updated_at: string
          whatsapp: string | null
          youtube: string | null
        }
        Insert: {
          about_image_url?: string | null
          about_text?: string | null
          active_theme?: string
          address?: string | null
          cookie_text?: string | null
          created_at?: string
          email?: string | null
          facebook?: string | null
          google_analytics_id?: string | null
          hero_image_url?: string | null
          id?: string
          instagram?: string | null
          kvkk_text?: string | null
          linkedin?: string | null
          logo_url?: string | null
          meta_description?: string | null
          meta_title?: string | null
          phone?: string | null
          site_name?: string
          tagline?: string | null
          updated_at?: string
          whatsapp?: string | null
          youtube?: string | null
        }
        Update: {
          about_image_url?: string | null
          about_text?: string | null
          active_theme?: string
          address?: string | null
          cookie_text?: string | null
          created_at?: string
          email?: string | null
          facebook?: string | null
          google_analytics_id?: string | null
          hero_image_url?: string | null
          id?: string
          instagram?: string | null
          kvkk_text?: string | null
          linkedin?: string | null
          logo_url?: string | null
          meta_description?: string | null
          meta_title?: string | null
          phone?: string | null
          site_name?: string
          tagline?: string | null
          updated_at?: string
          whatsapp?: string | null
          youtube?: string | null
        }
        Relationships: []
      }
      success_stories: {
        Row: {
          after_image_url: string | null
          before_image_url: string | null
          client_display_name: string | null
          consent_granted: boolean
          created_at: string
          display_order: number
          duration_weeks: number | null
          id: string
          is_published: boolean
          story: string | null
          title: string
          updated_at: string
          weight_lost_kg: number | null
        }
        Insert: {
          after_image_url?: string | null
          before_image_url?: string | null
          client_display_name?: string | null
          consent_granted?: boolean
          created_at?: string
          display_order?: number
          duration_weeks?: number | null
          id?: string
          is_published?: boolean
          story?: string | null
          title: string
          updated_at?: string
          weight_lost_kg?: number | null
        }
        Update: {
          after_image_url?: string | null
          before_image_url?: string | null
          client_display_name?: string | null
          consent_granted?: boolean
          created_at?: string
          display_order?: number
          duration_weeks?: number | null
          id?: string
          is_published?: boolean
          story?: string | null
          title?: string
          updated_at?: string
          weight_lost_kg?: number | null
        }
        Relationships: []
      }
      testimonials: {
        Row: {
          approved_at: string | null
          category: string | null
          client_id: string | null
          content: string
          created_at: string
          display_name: string
          display_order: number
          id: string
          is_published: boolean
          rating: number
          status: Database["public"]["Enums"]["testimonial_status"]
          title: string | null
          updated_at: string
        }
        Insert: {
          approved_at?: string | null
          category?: string | null
          client_id?: string | null
          content: string
          created_at?: string
          display_name: string
          display_order?: number
          id?: string
          is_published?: boolean
          rating: number
          status?: Database["public"]["Enums"]["testimonial_status"]
          title?: string | null
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          category?: string | null
          client_id?: string | null
          content?: string
          created_at?: string
          display_name?: string
          display_order?: number
          id?: string
          is_published?: boolean
          rating?: number
          status?: Database["public"]["Enums"]["testimonial_status"]
          title?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "testimonials_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          awarded_at: string
          badge_id: string
          client_id: string
          id: string
          notes: string | null
        }
        Insert: {
          awarded_at?: string
          badge_id: string
          client_id: string
          id?: string
          notes?: string | null
        }
        Update: {
          awarded_at?: string
          badge_id?: string
          client_id?: string
          id?: string
          notes?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_id_fkey"
            columns: ["badge_id"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_badges_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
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
      water_logs: {
        Row: {
          client_id: string
          created_at: string
          glasses: number
          goal_glasses: number
          id: string
          log_date: string
          updated_at: string
        }
        Insert: {
          client_id: string
          created_at?: string
          glasses?: number
          goal_glasses?: number
          id?: string
          log_date?: string
          updated_at?: string
        }
        Update: {
          client_id?: string
          created_at?: string
          glasses?: number
          goal_glasses?: number
          id?: string
          log_date?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "water_logs_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
        ]
      }
      weekly_compliance_summary: {
        Row: {
          adaptation_notes: string | null
          adapted_for_next_week: boolean
          client_id: string
          compliance_pct: number | null
          created_at: string
          engaged_days: number
          id: string
          partial_days: number
          plan_id: string | null
          silent_days: number
          total_actual_kcal: number | null
          total_planned_kcal: number | null
          updated_at: string
          week_start: string
          weekly_deviation_kcal: number | null
        }
        Insert: {
          adaptation_notes?: string | null
          adapted_for_next_week?: boolean
          client_id: string
          compliance_pct?: number | null
          created_at?: string
          engaged_days?: number
          id?: string
          partial_days?: number
          plan_id?: string | null
          silent_days?: number
          total_actual_kcal?: number | null
          total_planned_kcal?: number | null
          updated_at?: string
          week_start: string
          weekly_deviation_kcal?: number | null
        }
        Update: {
          adaptation_notes?: string | null
          adapted_for_next_week?: boolean
          client_id?: string
          compliance_pct?: number | null
          created_at?: string
          engaged_days?: number
          id?: string
          partial_days?: number
          plan_id?: string | null
          silent_days?: number
          total_actual_kcal?: number | null
          total_planned_kcal?: number | null
          updated_at?: string
          week_start?: string
          weekly_deviation_kcal?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "weekly_compliance_summary_client_id_fkey"
            columns: ["client_id"]
            isOneToOne: false
            referencedRelation: "clients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "weekly_compliance_summary_plan_id_fkey"
            columns: ["plan_id"]
            isOneToOne: false
            referencedRelation: "diet_plans"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      award_badge: {
        Args: { _badge_code: string; _client_id: string; _notes?: string }
        Returns: undefined
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_dietitian_or_admin: { Args: { _user_id: string }; Returns: boolean }
    }
    Enums: {
      app_role: "super_admin" | "dietitian" | "client"
      appointment_status: "pending" | "confirmed" | "completed" | "cancelled"
      appointment_type: "online" | "in_person"
      diet_plan_status: "active" | "paused" | "archived"
      gender_type: "male" | "female" | "other" | "prefer_not_to_say"
      goal_status: "active" | "achieved" | "abandoned"
      goal_type:
        | "weight"
        | "waist"
        | "body_fat"
        | "water"
        | "steps"
        | "habit"
        | "custom"
      meal_type:
        | "breakfast"
        | "morning_snack"
        | "lunch"
        | "afternoon_snack"
        | "dinner"
        | "evening_snack"
      post_status: "draft" | "published" | "scheduled"
      testimonial_status: "pending" | "approved" | "rejected"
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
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
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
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
      app_role: ["super_admin", "dietitian", "client"],
      appointment_status: ["pending", "confirmed", "completed", "cancelled"],
      appointment_type: ["online", "in_person"],
      diet_plan_status: ["active", "paused", "archived"],
      gender_type: ["male", "female", "other", "prefer_not_to_say"],
      goal_status: ["active", "achieved", "abandoned"],
      goal_type: [
        "weight",
        "waist",
        "body_fat",
        "water",
        "steps",
        "habit",
        "custom",
      ],
      meal_type: [
        "breakfast",
        "morning_snack",
        "lunch",
        "afternoon_snack",
        "dinner",
        "evening_snack",
      ],
      post_status: ["draft", "published", "scheduled"],
      testimonial_status: ["pending", "approved", "rejected"],
    },
  },
} as const
