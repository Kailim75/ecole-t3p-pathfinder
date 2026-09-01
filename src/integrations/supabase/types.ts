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
      app_events: {
        Row: {
          created_at: string
          id: string
          level: string
          message: string
          metadata: Json | null
          org_id: string | null
          type: string
        }
        Insert: {
          created_at?: string
          id?: string
          level?: string
          message: string
          metadata?: Json | null
          org_id?: string | null
          type: string
        }
        Update: {
          created_at?: string
          id?: string
          level?: string
          message?: string
          metadata?: Json | null
          org_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "app_events_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_audit_log: {
        Row: {
          action: string
          actor_id: string
          attendance_record_id: string
          created_at: string
          id: string
          metadata: Json | null
        }
        Insert: {
          action: string
          actor_id: string
          attendance_record_id: string
          created_at?: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string
          attendance_record_id?: string
          created_at?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "attendance_audit_log_attendance_record_id_fkey"
            columns: ["attendance_record_id"]
            isOneToOne: false
            referencedRelation: "attendance_records"
            referencedColumns: ["id"]
          },
        ]
      }
      attendance_records: {
        Row: {
          check_in_at: string | null
          check_out_at: string | null
          created_at: string
          id: string
          proof: Json | null
          session_id: string
          signature_method: string
          signed_by_learner_at: string | null
          signed_by_trainer_at: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          id?: string
          proof?: Json | null
          session_id: string
          signature_method?: string
          signed_by_learner_at?: string | null
          signed_by_trainer_at?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          check_in_at?: string | null
          check_out_at?: string | null
          created_at?: string
          id?: string
          proof?: Json | null
          session_id?: string
          signature_method?: string
          signed_by_learner_at?: string | null
          signed_by_trainer_at?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "attendance_records_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "training_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      audit_content_access: {
        Row: {
          action: string
          asset_id: string | null
          created_at: string
          id: string
          ip_address: string | null
          module_id: string | null
          org_id: string
          user_id: string
        }
        Insert: {
          action?: string
          asset_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          module_id?: string | null
          org_id: string
          user_id: string
        }
        Update: {
          action?: string
          asset_id?: string | null
          created_at?: string
          id?: string
          ip_address?: string | null
          module_id?: string | null
          org_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "audit_content_access_asset_id_fkey"
            columns: ["asset_id"]
            isOneToOne: false
            referencedRelation: "module_assets"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_content_access_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "audit_content_access_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      backfill_audit_log: {
        Row: {
          created_at: string | null
          id: string
          issue_type: string
          metadata: Json | null
          record_id: string | null
          table_name: string
        }
        Insert: {
          created_at?: string | null
          id?: string
          issue_type: string
          metadata?: Json | null
          record_id?: string | null
          table_name: string
        }
        Update: {
          created_at?: string | null
          id?: string
          issue_type?: string
          metadata?: Json | null
          record_id?: string | null
          table_name?: string
        }
        Relationships: []
      }
      badges: {
        Row: {
          category: string
          created_at: string
          description: string
          icon: string
          id: string
          key: string
          threshold: number | null
          title: string
        }
        Insert: {
          category: string
          created_at?: string
          description: string
          icon?: string
          id?: string
          key: string
          threshold?: number | null
          title: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string
          icon?: string
          id?: string
          key?: string
          threshold?: number | null
          title?: string
        }
        Relationships: []
      }
      certificates: {
        Row: {
          certificate_number: string
          created_at: string
          enrollment_id: string
          formation_id: string
          id: string
          issued_at: string
          metadata: Json
          org_id: string
          pdf_path: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          certificate_number: string
          created_at?: string
          enrollment_id: string
          formation_id: string
          id?: string
          issued_at?: string
          metadata?: Json
          org_id: string
          pdf_path?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          certificate_number?: string
          created_at?: string
          enrollment_id?: string
          formation_id?: string
          id?: string
          issued_at?: string
          metadata?: Json
          org_id?: string
          pdf_path?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "certificates_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "certificates_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "certificates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      cohort_members: {
        Row: {
          cohort_id: string
          created_at: string
          id: string
          role_in_cohort: string
          user_id: string
        }
        Insert: {
          cohort_id: string
          created_at?: string
          id?: string
          role_in_cohort?: string
          user_id: string
        }
        Update: {
          cohort_id?: string
          created_at?: string
          id?: string
          role_in_cohort?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohort_members_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
        ]
      }
      cohorts: {
        Row: {
          created_at: string
          created_by: string
          end_date: string
          formation_id: string | null
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          name: string
          org_id: string | null
          start_date: string
          status: string
        }
        Insert: {
          created_at?: string
          created_by: string
          end_date: string
          formation_id?: string | null
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          name: string
          org_id?: string | null
          start_date: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          end_date?: string
          formation_id?: string | null
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          name?: string
          org_id?: string | null
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cohorts_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cohorts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      completion_rules: {
        Row: {
          created_at: string
          formation_type: string
          id: string
          min_attendance_percent: number
          min_readiness_score: number
          required_forms_keys: string[]
          updated_at: string
        }
        Insert: {
          created_at?: string
          formation_type: string
          id?: string
          min_attendance_percent?: number
          min_readiness_score?: number
          required_forms_keys?: string[]
          updated_at?: string
        }
        Update: {
          created_at?: string
          formation_type?: string
          id?: string
          min_attendance_percent?: number
          min_readiness_score?: number
          required_forms_keys?: string[]
          updated_at?: string
        }
        Relationships: []
      }
      content_pack_items: {
        Row: {
          created_at: string
          entity_id: string
          entity_type: string
          id: string
          metadata: Json | null
          pack_id: string
        }
        Insert: {
          created_at?: string
          entity_id: string
          entity_type: string
          id?: string
          metadata?: Json | null
          pack_id: string
        }
        Update: {
          created_at?: string
          entity_id?: string
          entity_type?: string
          id?: string
          metadata?: Json | null
          pack_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_pack_items_pack_id_fkey"
            columns: ["pack_id"]
            isOneToOne: false
            referencedRelation: "content_packs"
            referencedColumns: ["id"]
          },
        ]
      }
      content_packs: {
        Row: {
          created_at: string
          created_by: string | null
          description: string | null
          id: string
          name: string
          org_id: string | null
          scope: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name: string
          org_id?: string | null
          scope?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          description?: string | null
          id?: string
          name?: string
          org_id?: string | null
          scope?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_packs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      course_resources: {
        Row: {
          cohort_id: string | null
          created_at: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          module: string
          resource_type: string
          status: string
          storage_path: string
          submodule_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: number
          visible_from: string | null
          visible_to: string | null
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          module: string
          resource_type?: string
          status?: string
          storage_path: string
          submodule_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          module?: string
          resource_type?: string
          status?: string
          storage_path?: string
          submodule_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "course_resources_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "course_resources_submodule_id_fkey"
            columns: ["submodule_id"]
            isOneToOne: false
            referencedRelation: "submodules"
            referencedColumns: ["id"]
          },
        ]
      }
      document_audit_log: {
        Row: {
          action: string
          actor_id: string
          created_at: string
          document_id: string
          id: string
          metadata: Json | null
        }
        Insert: {
          action: string
          actor_id: string
          created_at?: string
          document_id: string
          id?: string
          metadata?: Json | null
        }
        Update: {
          action?: string
          actor_id?: string
          created_at?: string
          document_id?: string
          id?: string
          metadata?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "document_audit_log_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_generation_jobs: {
        Row: {
          context_type: string
          created_at: string
          error_code: string | null
          error_message: string | null
          finished_at: string | null
          id: string
          last_retry_at: string | null
          missing_fields: Json
          org_id: string
          output_path: string | null
          prospect_id: string | null
          qa_checked_at: string | null
          qa_issues: Json
          qa_score: number | null
          retry_count: number
          session_id: string | null
          started_at: string | null
          status: string
          template_id: string
          updated_at: string
          user_id: string | null
        }
        Insert: {
          context_type: string
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          last_retry_at?: string | null
          missing_fields?: Json
          org_id: string
          output_path?: string | null
          prospect_id?: string | null
          qa_checked_at?: string | null
          qa_issues?: Json
          qa_score?: number | null
          retry_count?: number
          session_id?: string | null
          started_at?: string | null
          status?: string
          template_id: string
          updated_at?: string
          user_id?: string | null
        }
        Update: {
          context_type?: string
          created_at?: string
          error_code?: string | null
          error_message?: string | null
          finished_at?: string | null
          id?: string
          last_retry_at?: string | null
          missing_fields?: Json
          org_id?: string
          output_path?: string | null
          prospect_id?: string | null
          qa_checked_at?: string | null
          qa_issues?: Json
          qa_score?: number | null
          retry_count?: number
          session_id?: string | null
          started_at?: string | null
          status?: string
          template_id?: string
          updated_at?: string
          user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_generation_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_generation_jobs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      document_generation_logs: {
        Row: {
          created_at: string
          id: string
          job_id: string | null
          level: string
          message: string
          org_id: string
          payload: Json
        }
        Insert: {
          created_at?: string
          id?: string
          job_id?: string | null
          level?: string
          message: string
          org_id: string
          payload?: Json
        }
        Update: {
          created_at?: string
          id?: string
          job_id?: string | null
          level?: string
          message?: string
          org_id?: string
          payload?: Json
        }
        Relationships: [
          {
            foreignKeyName: "document_generation_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "document_generation_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_generation_logs_job_id_fkey"
            columns: ["job_id"]
            isOneToOne: false
            referencedRelation: "v_document_generation_jobs"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_generation_logs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      document_sign_requests: {
        Row: {
          created_at: string
          document_id: string
          expires_at: string | null
          id: string
          signed_proof_storage_path: string | null
          signer_user_id: string
          status: string
        }
        Insert: {
          created_at?: string
          document_id: string
          expires_at?: string | null
          id?: string
          signed_proof_storage_path?: string | null
          signer_user_id: string
          status?: string
        }
        Update: {
          created_at?: string
          document_id?: string
          expires_at?: string | null
          id?: string
          signed_proof_storage_path?: string | null
          signer_user_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "document_sign_requests_document_id_fkey"
            columns: ["document_id"]
            isOneToOne: false
            referencedRelation: "documents"
            referencedColumns: ["id"]
          },
        ]
      }
      document_templates: {
        Row: {
          ai_draft_body: string | null
          ai_draft_schema: Json
          ai_enabled: boolean
          ai_instructions: string | null
          ai_last_result: Json
          ai_last_run_at: string | null
          category: string
          created_at: string
          created_by: string | null
          css: string | null
          engine: string
          format: string
          html_body: string
          id: string
          is_active: boolean
          key: string
          name: string
          org_id: string | null
          status: string
          template_body: string
          title: string
          updated_at: string
          updated_by: string | null
          variables_schema: Json
          version: number
        }
        Insert: {
          ai_draft_body?: string | null
          ai_draft_schema?: Json
          ai_enabled?: boolean
          ai_instructions?: string | null
          ai_last_result?: Json
          ai_last_run_at?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          css?: string | null
          engine?: string
          format?: string
          html_body?: string
          id?: string
          is_active?: boolean
          key: string
          name: string
          org_id?: string | null
          status?: string
          template_body: string
          title: string
          updated_at?: string
          updated_by?: string | null
          variables_schema?: Json
          version?: number
        }
        Update: {
          ai_draft_body?: string | null
          ai_draft_schema?: Json
          ai_enabled?: boolean
          ai_instructions?: string | null
          ai_last_result?: Json
          ai_last_run_at?: string | null
          category?: string
          created_at?: string
          created_by?: string | null
          css?: string | null
          engine?: string
          format?: string
          html_body?: string
          id?: string
          is_active?: boolean
          key?: string
          name?: string
          org_id?: string | null
          status?: string
          template_body?: string
          title?: string
          updated_at?: string
          updated_by?: string | null
          variables_schema?: Json
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "document_templates_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      documents: {
        Row: {
          cohort_id: string | null
          created_at: string
          created_by: string | null
          error_message: string | null
          file_name: string | null
          formation_type: Database["public"]["Enums"]["formation_type"] | null
          generated_at: string | null
          id: string
          mime_type: string
          org_id: string | null
          payload: Json
          sent_at: string | null
          signed_at: string | null
          status: string
          storage_path: string | null
          template_id: string
          updated_at: string
          user_id: string
          viewed_at: string | null
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          file_name?: string | null
          formation_type?: Database["public"]["Enums"]["formation_type"] | null
          generated_at?: string | null
          id?: string
          mime_type?: string
          org_id?: string | null
          payload?: Json
          sent_at?: string | null
          signed_at?: string | null
          status?: string
          storage_path?: string | null
          template_id: string
          updated_at?: string
          user_id: string
          viewed_at?: string | null
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          error_message?: string | null
          file_name?: string | null
          formation_type?: Database["public"]["Enums"]["formation_type"] | null
          generated_at?: string | null
          id?: string
          mime_type?: string
          org_id?: string | null
          payload?: Json
          sent_at?: string | null
          signed_at?: string | null
          status?: string
          storage_path?: string | null
          template_id?: string
          updated_at?: string
          user_id?: string
          viewed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "documents_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "documents_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      email_notifications_log: {
        Row: {
          created_at: string
          error: string | null
          id: string
          notification_id: string | null
          provider_message_id: string | null
          status: string
          subject: string
          template_key: string
          user_id: string
        }
        Insert: {
          created_at?: string
          error?: string | null
          id?: string
          notification_id?: string | null
          provider_message_id?: string | null
          status?: string
          subject: string
          template_key: string
          user_id: string
        }
        Update: {
          created_at?: string
          error?: string | null
          id?: string
          notification_id?: string | null
          provider_message_id?: string | null
          status?: string
          subject?: string
          template_key?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "email_notifications_log_notification_id_fkey"
            columns: ["notification_id"]
            isOneToOne: false
            referencedRelation: "notifications"
            referencedColumns: ["id"]
          },
        ]
      }
      enrollments: {
        Row: {
          cohort_id: string | null
          created_at: string
          formation_id: string
          id: string
          org_id: string | null
          status: string
          updated_at: string
          user_id: string
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          formation_id: string
          id?: string
          org_id?: string | null
          status?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          formation_id?: string
          id?: string
          org_id?: string | null
          status?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_forms: {
        Row: {
          cohort_id: string | null
          created_at: string
          created_by: string | null
          id: string
          key: string
          org_id: string | null
          questions: Json
          status: string
          title: string
          updated_at: string
          version: number
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key?: string
          org_id?: string | null
          questions?: Json
          status?: string
          title: string
          updated_at?: string
          version?: number
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          created_by?: string | null
          id?: string
          key?: string
          org_id?: string | null
          questions?: Json
          status?: string
          title?: string
          updated_at?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_forms_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_forms_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      evaluation_responses: {
        Row: {
          answers: Json
          cohort_id: string | null
          form_id: string
          id: string
          org_id: string | null
          score_summary: Json | null
          submitted_at: string
          user_id: string
        }
        Insert: {
          answers?: Json
          cohort_id?: string | null
          form_id: string
          id?: string
          org_id?: string | null
          score_summary?: Json | null
          submitted_at?: string
          user_id: string
        }
        Update: {
          answers?: Json
          cohort_id?: string | null
          form_id?: string
          id?: string
          org_id?: string | null
          score_summary?: Json | null
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "evaluation_responses_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_responses_form_id_fkey"
            columns: ["form_id"]
            isOneToOne: false
            referencedRelation: "evaluation_forms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "evaluation_responses_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_attempts: {
        Row: {
          answers: Json
          enrollment_id: string | null
          exam_id: string
          finished_at: string | null
          id: string
          org_id: string
          score: number | null
          started_at: string
          status: string
          user_id: string
        }
        Insert: {
          answers?: Json
          enrollment_id?: string | null
          exam_id: string
          finished_at?: string | null
          id?: string
          org_id: string
          score?: number | null
          started_at?: string
          status?: string
          user_id: string
        }
        Update: {
          answers?: Json
          enrollment_id?: string | null
          exam_id?: string
          finished_at?: string | null
          id?: string
          org_id?: string
          score?: number | null
          started_at?: string
          status?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_attempts_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "exam_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_attempts_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      exam_question_sets: {
        Row: {
          exam_id: string
          id: string
          order_index: number
          org_id: string
          question_id: string
        }
        Insert: {
          exam_id: string
          id?: string
          order_index?: number
          org_id: string
          question_id: string
        }
        Update: {
          exam_id?: string
          id?: string
          order_index?: number
          org_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exam_question_sets_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_question_sets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exam_question_sets_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "qcm_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      exams: {
        Row: {
          created_at: string
          duration_min: number
          formation_id: string
          id: string
          is_published: boolean
          max_attempts: number
          org_id: string
          pass_score: number
          question_count: number
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          duration_min?: number
          formation_id: string
          id?: string
          is_published?: boolean
          max_attempts?: number
          org_id: string
          pass_score?: number
          question_count?: number
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          duration_min?: number
          formation_id?: string
          id?: string
          is_published?: boolean
          max_attempts?: number
          org_id?: string
          pass_score?: number
          question_count?: number
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "exams_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "exams_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      exercise_submissions: {
        Row: {
          exercise_id: string
          feedback: string | null
          file_url: string | null
          grade: number | null
          graded_at: string | null
          graded_by: string | null
          id: string
          status: string
          submitted_at: string
          user_id: string
        }
        Insert: {
          exercise_id: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          status?: string
          submitted_at?: string
          user_id: string
        }
        Update: {
          exercise_id?: string
          feedback?: string | null
          file_url?: string | null
          grade?: number | null
          graded_at?: string | null
          graded_by?: string | null
          id?: string
          status?: string
          submitted_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercise_submissions_exercise_id_fkey"
            columns: ["exercise_id"]
            isOneToOne: false
            referencedRelation: "exercises"
            referencedColumns: ["id"]
          },
        ]
      }
      exercises: {
        Row: {
          created_at: string
          description: string | null
          due_date: string | null
          id: string
          org_id: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          org_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          due_date?: string | null
          id?: string
          org_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "exercises_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      flashcard_progress: {
        Row: {
          flashcard_id: string
          id: string
          last_reviewed_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          flashcard_id: string
          id?: string
          last_reviewed_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          flashcard_id?: string
          id?: string
          last_reviewed_at?: string | null
          status?: string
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
          back_essential: string
          back_key_points: string[] | null
          back_tip: string | null
          back_trap: string | null
          cohort_id: string | null
          created_at: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          front: string
          id: string
          module: string
          sort_order: number
          status: string
          submodule_id: string | null
          updated_at: string
          updated_by: string | null
          version: number
          visible_from: string | null
          visible_to: string | null
        }
        Insert: {
          back_essential: string
          back_key_points?: string[] | null
          back_tip?: string | null
          back_trap?: string | null
          cohort_id?: string | null
          created_at?: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          front: string
          id?: string
          module: string
          sort_order?: number
          status?: string
          submodule_id?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Update: {
          back_essential?: string
          back_key_points?: string[] | null
          back_tip?: string | null
          back_trap?: string | null
          cohort_id?: string | null
          created_at?: string
          formation_type?: Database["public"]["Enums"]["formation_type"]
          front?: string
          id?: string
          module?: string
          sort_order?: number
          status?: string
          submodule_id?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flashcards_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flashcards_submodule_id_fkey"
            columns: ["submodule_id"]
            isOneToOne: false
            referencedRelation: "submodules"
            referencedColumns: ["id"]
          },
        ]
      }
      formation_doc_requirements: {
        Row: {
          created_at: string
          description: string | null
          doc_key: string
          formation_id: string
          id: string
          is_blocking: boolean
          label: string
          order_index: number
          org_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          doc_key: string
          formation_id: string
          id?: string
          is_blocking?: boolean
          label: string
          order_index?: number
          org_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          doc_key?: string
          formation_id?: string
          id?: string
          is_blocking?: boolean
          label?: string
          order_index?: number
          org_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formation_doc_requirements_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formation_doc_requirements_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      formation_modules: {
        Row: {
          formation_id: string
          id: string
          is_required: boolean
          module_id: string
          order_index: number
          org_id: string | null
          prereq_module_id: string | null
        }
        Insert: {
          formation_id: string
          id?: string
          is_required?: boolean
          module_id: string
          order_index?: number
          org_id?: string | null
          prereq_module_id?: string | null
        }
        Update: {
          formation_id?: string
          id?: string
          is_required?: boolean
          module_id?: string
          order_index?: number
          org_id?: string | null
          prereq_module_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "formation_modules_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formation_modules_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formation_modules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formation_modules_prereq_module_id_fkey"
            columns: ["prereq_module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      formations: {
        Row: {
          code: string
          created_at: string
          id: string
          is_active: boolean
          name: string
          org_id: string | null
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          id?: string
          is_active?: boolean
          name: string
          org_id?: string | null
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          id?: string
          is_active?: boolean
          name?: string
          org_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "formations_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      learner_doc_checklist: {
        Row: {
          created_at: string
          enrollment_id: string
          id: string
          org_id: string
          rejection_reason: string | null
          requirement_id: string
          status: string
          storage_path: string | null
          submitted_at: string | null
          updated_at: string
          validated_at: string | null
          validated_by: string | null
        }
        Insert: {
          created_at?: string
          enrollment_id: string
          id?: string
          org_id: string
          rejection_reason?: string | null
          requirement_id: string
          status?: string
          storage_path?: string | null
          submitted_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Update: {
          created_at?: string
          enrollment_id?: string
          id?: string
          org_id?: string
          rejection_reason?: string | null
          requirement_id?: string
          status?: string
          storage_path?: string | null
          submitted_at?: string | null
          updated_at?: string
          validated_at?: string | null
          validated_by?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "learner_doc_checklist_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_doc_checklist_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "learner_doc_checklist_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "learner_doc_checklist_requirement_id_fkey"
            columns: ["requirement_id"]
            isOneToOne: false
            referencedRelation: "formation_doc_requirements"
            referencedColumns: ["id"]
          },
        ]
      }
      lesson_progress: {
        Row: {
          completed_at: string | null
          created_at: string
          enrollment_id: string
          id: string
          last_seen_at: string | null
          lesson_id: string
          module_id: string
          org_id: string
          status: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          enrollment_id: string
          id?: string
          last_seen_at?: string | null
          lesson_id: string
          module_id: string
          org_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          enrollment_id?: string
          id?: string
          last_seen_at?: string | null
          lesson_id?: string
          module_id?: string
          org_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lesson_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "lesson_progress_lesson_id_fkey"
            columns: ["lesson_id"]
            isOneToOne: false
            referencedRelation: "module_lessons"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lesson_progress_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      module_assets: {
        Row: {
          asset_type: string
          created_at: string
          created_by: string | null
          id: string
          is_primary: boolean
          module_id: string
          org_id: string
          status: string
          storage_path: string
          title: string
          updated_at: string
        }
        Insert: {
          asset_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_primary?: boolean
          module_id: string
          org_id: string
          status?: string
          storage_path: string
          title: string
          updated_at?: string
        }
        Update: {
          asset_type?: string
          created_at?: string
          created_by?: string | null
          id?: string
          is_primary?: boolean
          module_id?: string
          org_id?: string
          status?: string
          storage_path?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_assets_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_assets_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      module_lessons: {
        Row: {
          content_markdown: string
          created_at: string
          estimated_minutes: number | null
          id: string
          is_published: boolean
          module_id: string
          order_index: number
          org_id: string
          title: string
          updated_at: string
        }
        Insert: {
          content_markdown?: string
          created_at?: string
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          module_id: string
          order_index?: number
          org_id: string
          title: string
          updated_at?: string
        }
        Update: {
          content_markdown?: string
          created_at?: string
          estimated_minutes?: number | null
          id?: string
          is_published?: boolean
          module_id?: string
          order_index?: number
          org_id?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_lessons_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_lessons_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      module_progress: {
        Row: {
          created_at: string
          enrollment_id: string
          id: string
          last_seen_at: string | null
          module_id: string
          org_id: string | null
          progress_percent: number
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          enrollment_id: string
          id?: string
          last_seen_at?: string | null
          module_id: string
          org_id?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          enrollment_id?: string
          id?: string
          last_seen_at?: string | null
          module_id?: string
          org_id?: string | null
          progress_percent?: number
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "module_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_progress_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "module_progress_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "module_progress_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      modules: {
        Row: {
          code: string
          created_at: string
          description: string | null
          id: string
          is_published: boolean
          module_type: string
          order_index: number
          org_id: string | null
          title: string
          updated_at: string
        }
        Insert: {
          code: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          module_type?: string
          order_index?: number
          org_id?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          code?: string
          created_at?: string
          description?: string | null
          id?: string
          is_published?: boolean
          module_type?: string
          order_index?: number
          org_id?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "modules_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_preferences: {
        Row: {
          digest_mode: string
          email_enabled: boolean
          inapp_enabled: boolean
          quiet_hours_end: number | null
          quiet_hours_start: number | null
          types_disabled: string[]
          updated_at: string
          user_id: string
        }
        Insert: {
          digest_mode?: string
          email_enabled?: boolean
          inapp_enabled?: boolean
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          types_disabled?: string[]
          updated_at?: string
          user_id: string
        }
        Update: {
          digest_mode?: string
          email_enabled?: boolean
          inapp_enabled?: boolean
          quiet_hours_end?: number | null
          quiet_hours_start?: number | null
          types_disabled?: string[]
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          action_url: string | null
          created_at: string
          id: string
          message: string
          metadata: Json | null
          org_id: string | null
          read: boolean
          status: string
          title: string
          type: string
          user_id: string
        }
        Insert: {
          action_url?: string | null
          created_at?: string
          id?: string
          message: string
          metadata?: Json | null
          org_id?: string | null
          read?: boolean
          status?: string
          title: string
          type?: string
          user_id: string
        }
        Update: {
          action_url?: string | null
          created_at?: string
          id?: string
          message?: string
          metadata?: Json | null
          org_id?: string | null
          read?: boolean
          status?: string
          title?: string
          type?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "notifications_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_audit_log: {
        Row: {
          action: string
          actor_user_id: string
          created_at: string
          id: string
          org_id: string
          payload: Json
          target_user_id: string | null
        }
        Insert: {
          action: string
          actor_user_id: string
          created_at?: string
          id?: string
          org_id: string
          payload?: Json
          target_user_id?: string | null
        }
        Update: {
          action?: string
          actor_user_id?: string
          created_at?: string
          id?: string
          org_id?: string
          payload?: Json
          target_user_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "org_audit_log_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_branding: {
        Row: {
          email_from_address: string | null
          email_from_name: string | null
          footer_text: string | null
          logo_url: string | null
          org_id: string
          primary_color: string | null
          reply_to: string | null
          updated_at: string
        }
        Insert: {
          email_from_address?: string | null
          email_from_name?: string | null
          footer_text?: string | null
          logo_url?: string | null
          org_id: string
          primary_color?: string | null
          reply_to?: string | null
          updated_at?: string
        }
        Update: {
          email_from_address?: string | null
          email_from_name?: string | null
          footer_text?: string | null
          logo_url?: string | null
          org_id?: string
          primary_color?: string | null
          reply_to?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_branding_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: true
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      org_invites: {
        Row: {
          accepted_at: string | null
          created_at: string
          email: string
          expires_at: string
          id: string
          invited_by: string
          org_id: string
          role: string
          token_hash: string
        }
        Insert: {
          accepted_at?: string | null
          created_at?: string
          email: string
          expires_at?: string
          id?: string
          invited_by: string
          org_id: string
          role?: string
          token_hash: string
        }
        Update: {
          accepted_at?: string | null
          created_at?: string
          email?: string
          expires_at?: string
          id?: string
          invited_by?: string
          org_id?: string
          role?: string
          token_hash?: string
        }
        Relationships: [
          {
            foreignKeyName: "org_invites_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organization_members: {
        Row: {
          access_status: string
          created_at: string
          id: string
          org_id: string
          role: string
          suspended_note: string | null
          suspended_reason: string | null
          suspended_until: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          access_status?: string
          created_at?: string
          id?: string
          org_id: string
          role?: string
          suspended_note?: string | null
          suspended_reason?: string | null
          suspended_until?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          access_status?: string
          created_at?: string
          id?: string
          org_id?: string
          role?: string
          suspended_note?: string | null
          suspended_reason?: string | null
          suspended_until?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "organization_members_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      organizations: {
        Row: {
          billing_status: string
          created_at: string
          grace_period_end: string | null
          id: string
          lms_strict_mode: boolean
          max_emails_per_day: number
          max_learners: number
          max_storage_gb: number
          name: string
          plan_key: string
          slug: string
          status: string
          suspended_at: string | null
          suspension_note: string | null
          suspension_reason: string | null
          updated_at: string
        }
        Insert: {
          billing_status?: string
          created_at?: string
          grace_period_end?: string | null
          id?: string
          lms_strict_mode?: boolean
          max_emails_per_day?: number
          max_learners?: number
          max_storage_gb?: number
          name: string
          plan_key?: string
          slug: string
          status?: string
          suspended_at?: string | null
          suspension_note?: string | null
          suspension_reason?: string | null
          updated_at?: string
        }
        Update: {
          billing_status?: string
          created_at?: string
          grace_period_end?: string | null
          id?: string
          lms_strict_mode?: boolean
          max_emails_per_day?: number
          max_learners?: number
          max_storage_gb?: number
          name?: string
          plan_key?: string
          slug?: string
          status?: string
          suspended_at?: string | null
          suspension_note?: string | null
          suspension_reason?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      positionnement_attempts: {
        Row: {
          answers: Json | null
          finished_at: string | null
          id: string
          score: number | null
          started_at: string
          test_id: string
          user_id: string
        }
        Insert: {
          answers?: Json | null
          finished_at?: string | null
          id?: string
          score?: number | null
          started_at?: string
          test_id: string
          user_id: string
        }
        Update: {
          answers?: Json | null
          finished_at?: string | null
          id?: string
          score?: number | null
          started_at?: string
          test_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positionnement_attempts_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "positionnement_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      positionnement_questions: {
        Row: {
          choices: Json
          correct_answer: number
          explanation: string | null
          id: string
          question: string
          sort_order: number
          test_id: string
        }
        Insert: {
          choices?: Json
          correct_answer?: number
          explanation?: string | null
          id?: string
          question: string
          sort_order?: number
          test_id: string
        }
        Update: {
          choices?: Json
          correct_answer?: number
          explanation?: string | null
          id?: string
          question?: string
          sort_order?: number
          test_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "positionnement_questions_test_id_fkey"
            columns: ["test_id"]
            isOneToOne: false
            referencedRelation: "positionnement_tests"
            referencedColumns: ["id"]
          },
        ]
      }
      positionnement_tests: {
        Row: {
          cohort_id: string | null
          created_at: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          org_id: string | null
          status: string
          title: string
          updated_at: string
        }
        Insert: {
          cohort_id?: string | null
          created_at?: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          org_id?: string | null
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          cohort_id?: string | null
          created_at?: string
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          org_id?: string | null
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "positionnement_tests_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "positionnement_tests_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          end_date: string | null
          first_name: string
          formation_type: Database["public"]["Enums"]["formation_type"] | null
          id: string
          is_active: boolean
          last_name: string
          org_id: string | null
          phone: string | null
          start_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          end_date?: string | null
          first_name?: string
          formation_type?: Database["public"]["Enums"]["formation_type"] | null
          id?: string
          is_active?: boolean
          last_name?: string
          org_id?: string | null
          phone?: string | null
          start_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          end_date?: string | null
          first_name?: string
          formation_type?: Database["public"]["Enums"]["formation_type"] | null
          id?: string
          is_active?: boolean
          last_name?: string
          org_id?: string | null
          phone?: string | null
          start_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "profiles_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      prospects: {
        Row: {
          assigned_to: string | null
          city: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          metadata: Json
          notes: string | null
          org_id: string
          phone: string | null
          source: string | null
          status: string
          updated_at: string
        }
        Insert: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          metadata?: Json
          notes?: string | null
          org_id: string
          phone?: string | null
          source?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          assigned_to?: string | null
          city?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          metadata?: Json
          notes?: string | null
          org_id?: string
          phone?: string | null
          source?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "prospects_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      qcm_attempts: {
        Row: {
          answers: Json | null
          completed_at: string | null
          correct_answers: number | null
          exam_id: string
          id: string
          mode: string | null
          module: string | null
          score: number | null
          started_at: string
          submodule_id: string | null
          total_questions: number | null
          user_id: string
        }
        Insert: {
          answers?: Json | null
          completed_at?: string | null
          correct_answers?: number | null
          exam_id: string
          id?: string
          mode?: string | null
          module?: string | null
          score?: number | null
          started_at?: string
          submodule_id?: string | null
          total_questions?: number | null
          user_id: string
        }
        Update: {
          answers?: Json | null
          completed_at?: string | null
          correct_answers?: number | null
          exam_id?: string
          id?: string
          mode?: string | null
          module?: string | null
          score?: number | null
          started_at?: string
          submodule_id?: string | null
          total_questions?: number | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qcm_attempts_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "qcm_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_attempts_submodule_id_fkey"
            columns: ["submodule_id"]
            isOneToOne: false
            referencedRelation: "submodules"
            referencedColumns: ["id"]
          },
        ]
      }
      qcm_choices: {
        Row: {
          id: string
          is_correct: boolean
          label: string
          order_index: number
          org_id: string
          question_id: string
        }
        Insert: {
          id?: string
          is_correct?: boolean
          label: string
          order_index?: number
          org_id: string
          question_id: string
        }
        Update: {
          id?: string
          is_correct?: boolean
          label?: string
          order_index?: number
          org_id?: string
          question_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "qcm_choices_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_choices_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "qcm_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      qcm_exams: {
        Row: {
          created_at: string
          description: string | null
          duration_minutes: number
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          org_id: string | null
          title: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          org_id?: string | null
          title: string
        }
        Update: {
          created_at?: string
          description?: string | null
          duration_minutes?: number
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          org_id?: string | null
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "qcm_exams_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      qcm_questions: {
        Row: {
          cohort_id: string | null
          correct_answer: number
          difficulty: string
          exam_id: string
          explanation: string | null
          id: string
          module_id: string | null
          options: Json
          org_id: string | null
          prompt: string | null
          question: string
          quiz_id: string | null
          reference_text: string | null
          sort_order: number
          status: string
          submodule_id: string | null
          tags: string[]
          traps: string | null
          updated_at: string
          updated_by: string | null
          version: number
          visible_from: string | null
          visible_to: string | null
        }
        Insert: {
          cohort_id?: string | null
          correct_answer: number
          difficulty?: string
          exam_id: string
          explanation?: string | null
          id?: string
          module_id?: string | null
          options?: Json
          org_id?: string | null
          prompt?: string | null
          question: string
          quiz_id?: string | null
          reference_text?: string | null
          sort_order?: number
          status?: string
          submodule_id?: string | null
          tags?: string[]
          traps?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Update: {
          cohort_id?: string | null
          correct_answer?: number
          difficulty?: string
          exam_id?: string
          explanation?: string | null
          id?: string
          module_id?: string | null
          options?: Json
          org_id?: string | null
          prompt?: string | null
          question?: string
          quiz_id?: string | null
          reference_text?: string | null
          sort_order?: number
          status?: string
          submodule_id?: string | null
          tags?: string[]
          traps?: string | null
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "qcm_questions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_questions_exam_id_fkey"
            columns: ["exam_id"]
            isOneToOne: false
            referencedRelation: "qcm_exams"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_questions_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_questions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_questions_quiz_id_fkey"
            columns: ["quiz_id"]
            isOneToOne: false
            referencedRelation: "qcm_quizzes"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_questions_submodule_id_fkey"
            columns: ["submodule_id"]
            isOneToOne: false
            referencedRelation: "submodules"
            referencedColumns: ["id"]
          },
        ]
      }
      qcm_quizzes: {
        Row: {
          created_at: string
          id: string
          is_published: boolean
          max_attempts: number
          module_id: string
          org_id: string
          pass_score: number
          remediation_for_user: string | null
          title: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_published?: boolean
          max_attempts?: number
          module_id: string
          org_id: string
          pass_score?: number
          remediation_for_user?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          is_published?: boolean
          max_attempts?: number
          module_id?: string
          org_id?: string
          pass_score?: number
          remediation_for_user?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "qcm_quizzes_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "qcm_quizzes_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      question_flags: {
        Row: {
          created_at: string
          flag_type: string
          id: string
          question_id: string
          user_id: string
        }
        Insert: {
          created_at?: string
          flag_type?: string
          id?: string
          question_id: string
          user_id: string
        }
        Update: {
          created_at?: string
          flag_type?: string
          id?: string
          question_id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "question_flags_question_id_fkey"
            columns: ["question_id"]
            isOneToOne: false
            referencedRelation: "qcm_questions"
            referencedColumns: ["id"]
          },
        ]
      }
      reminders: {
        Row: {
          checklist_item_id: string | null
          created_at: string
          enrollment_id: string | null
          id: string
          last_sent_at: string | null
          module_id: string | null
          next_send_at: string | null
          org_id: string
          payload: Json
          reminder_type: string
          resolved_at: string | null
          send_count: number
          status: string
          target_type: string
          target_user_id: string
          updated_at: string
        }
        Insert: {
          checklist_item_id?: string | null
          created_at?: string
          enrollment_id?: string | null
          id?: string
          last_sent_at?: string | null
          module_id?: string | null
          next_send_at?: string | null
          org_id: string
          payload?: Json
          reminder_type: string
          resolved_at?: string | null
          send_count?: number
          status?: string
          target_type: string
          target_user_id: string
          updated_at?: string
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string
          enrollment_id?: string | null
          id?: string
          last_sent_at?: string | null
          module_id?: string | null
          next_send_at?: string | null
          org_id?: string
          payload?: Json
          reminder_type?: string
          resolved_at?: string | null
          send_count?: number
          status?: string
          target_type?: string
          target_user_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "reminders_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "learner_doc_checklist"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "reminders_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      revision_sheets: {
        Row: {
          astuces: string | null
          cohort_id: string | null
          confusion: string | null
          created_at: string
          essentiel: string
          exemple_terrain: string | null
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          module: string
          piege_examen: string | null
          points_cles: string[]
          references_text: string | null
          status: string
          submodule_id: string | null
          title: string
          updated_at: string
          updated_by: string | null
          version: number
          visible_from: string | null
          visible_to: string | null
        }
        Insert: {
          astuces?: string | null
          cohort_id?: string | null
          confusion?: string | null
          created_at?: string
          essentiel?: string
          exemple_terrain?: string | null
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          module: string
          piege_examen?: string | null
          points_cles?: string[]
          references_text?: string | null
          status?: string
          submodule_id?: string | null
          title: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Update: {
          astuces?: string | null
          cohort_id?: string | null
          confusion?: string | null
          created_at?: string
          essentiel?: string
          exemple_terrain?: string | null
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          module?: string
          piege_examen?: string | null
          points_cles?: string[]
          references_text?: string | null
          status?: string
          submodule_id?: string | null
          title?: string
          updated_at?: string
          updated_by?: string | null
          version?: number
          visible_from?: string | null
          visible_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "revision_sheets_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "revision_sheets_submodule_id_fkey"
            columns: ["submodule_id"]
            isOneToOne: false
            referencedRelation: "submodules"
            referencedColumns: ["id"]
          },
        ]
      }
      submodules: {
        Row: {
          created_at: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id: string
          module: string
          name: string
          sort_order: number
        }
        Insert: {
          created_at?: string
          formation_type: Database["public"]["Enums"]["formation_type"]
          id?: string
          module: string
          name: string
          sort_order?: number
        }
        Update: {
          created_at?: string
          formation_type?: Database["public"]["Enums"]["formation_type"]
          id?: string
          module?: string
          name?: string
          sort_order?: number
        }
        Relationships: []
      }
      training_sessions: {
        Row: {
          cohort_id: string
          created_at: string
          created_by: string | null
          ends_at: string
          id: string
          location: string | null
          org_id: string | null
          session_code: string | null
          session_code_expires_at: string | null
          starts_at: string
          status: string
          timezone: string
          title: string
          trainer_id: string | null
          type: string
        }
        Insert: {
          cohort_id: string
          created_at?: string
          created_by?: string | null
          ends_at: string
          id?: string
          location?: string | null
          org_id?: string | null
          session_code?: string | null
          session_code_expires_at?: string | null
          starts_at: string
          status?: string
          timezone?: string
          title: string
          trainer_id?: string | null
          type?: string
        }
        Update: {
          cohort_id?: string
          created_at?: string
          created_by?: string | null
          ends_at?: string
          id?: string
          location?: string | null
          org_id?: string | null
          session_code?: string | null
          session_code_expires_at?: string | null
          starts_at?: string
          status?: string
          timezone?: string
          title?: string
          trainer_id?: string | null
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "training_sessions_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "training_sessions_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_badges: {
        Row: {
          badge_key: string
          earned_at: string
          id: string
          metadata: Json | null
          user_id: string
        }
        Insert: {
          badge_key: string
          earned_at?: string
          id?: string
          metadata?: Json | null
          user_id: string
        }
        Update: {
          badge_key?: string
          earned_at?: string
          id?: string
          metadata?: Json | null
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_badges_badge_key_fkey"
            columns: ["badge_key"]
            isOneToOne: false
            referencedRelation: "badges"
            referencedColumns: ["key"]
          },
        ]
      }
      user_org_context: {
        Row: {
          active_org_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          active_org_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          active_org_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_org_context_active_org_id_fkey"
            columns: ["active_org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
      user_readiness: {
        Row: {
          readiness_score: number
          status: string
          updated_at: string
          user_id: string
          weak_areas: Json | null
        }
        Insert: {
          readiness_score?: number
          status?: string
          updated_at?: string
          user_id: string
          weak_areas?: Json | null
        }
        Update: {
          readiness_score?: number
          status?: string
          updated_at?: string
          user_id?: string
          weak_areas?: Json | null
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Insert: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      user_streaks: {
        Row: {
          best_streak: number
          current_streak: number
          last_activity_date: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          best_streak?: number
          current_streak?: number
          last_activity_date?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          best_streak?: number
          current_streak?: number
          last_activity_date?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_training_context: {
        Row: {
          active_enrollment_id: string | null
          org_id: string | null
          updated_at: string
          user_id: string
        }
        Insert: {
          active_enrollment_id?: string | null
          org_id?: string | null
          updated_at?: string
          user_id: string
        }
        Update: {
          active_enrollment_id?: string | null
          org_id?: string | null
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_training_context_active_enrollment_id_fkey"
            columns: ["active_enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "user_training_context_active_enrollment_id_fkey"
            columns: ["active_enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "user_training_context_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      v_document_generation_jobs: {
        Row: {
          context_type: string | null
          created_at: string | null
          error_code: string | null
          error_message: string | null
          finished_at: string | null
          id: string | null
          last_retry_at: string | null
          missing_fields: Json | null
          org_id: string | null
          output_path: string | null
          prospect_id: string | null
          retry_count: number | null
          session_id: string | null
          started_at: string | null
          status: string | null
          template_category: string | null
          template_format: string | null
          template_id: string | null
          template_key: string | null
          template_name: string | null
          updated_at: string | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "document_generation_jobs_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "document_generation_jobs_template_id_fkey"
            columns: ["template_id"]
            isOneToOne: false
            referencedRelation: "document_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      v_learner_progress: {
        Row: {
          best_quiz_score: number | null
          cohort_id: string | null
          completed_lessons: number | null
          enrollment_id: string | null
          enrollment_status: string | null
          formation_code: string | null
          formation_id: string | null
          formation_name: string | null
          is_required: boolean | null
          module_code: string | null
          module_id: string | null
          module_last_seen: string | null
          module_order: number | null
          module_progress_id: string | null
          module_progress_percent: number | null
          module_status: string | null
          module_title: string | null
          org_id: string | null
          total_lessons: number | null
          total_quizzes: number | null
          user_id: string | null
        }
        Relationships: [
          {
            foreignKeyName: "enrollments_cohort_id_fkey"
            columns: ["cohort_id"]
            isOneToOne: false
            referencedRelation: "cohorts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_formation_id_fkey"
            columns: ["formation_id"]
            isOneToOne: false
            referencedRelation: "formations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "enrollments_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "formation_modules_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
        ]
      }
      v_reminders_to_send: {
        Row: {
          checklist_item_id: string | null
          created_at: string | null
          enrollment_id: string | null
          id: string | null
          last_sent_at: string | null
          module_id: string | null
          next_send_at: string | null
          org_id: string | null
          payload: Json | null
          reminder_type: string | null
          resolved_at: string | null
          send_count: number | null
          status: string | null
          target_type: string | null
          target_user_id: string | null
          updated_at: string | null
        }
        Insert: {
          checklist_item_id?: string | null
          created_at?: string | null
          enrollment_id?: string | null
          id?: string | null
          last_sent_at?: string | null
          module_id?: string | null
          next_send_at?: string | null
          org_id?: string | null
          payload?: Json | null
          reminder_type?: string | null
          resolved_at?: string | null
          send_count?: number | null
          status?: string | null
          target_type?: string | null
          target_user_id?: string | null
          updated_at?: string | null
        }
        Update: {
          checklist_item_id?: string | null
          created_at?: string | null
          enrollment_id?: string | null
          id?: string | null
          last_sent_at?: string | null
          module_id?: string | null
          next_send_at?: string | null
          org_id?: string | null
          payload?: Json | null
          reminder_type?: string | null
          resolved_at?: string | null
          send_count?: number | null
          status?: string | null
          target_type?: string | null
          target_user_id?: string | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "reminders_checklist_item_id_fkey"
            columns: ["checklist_item_id"]
            isOneToOne: false
            referencedRelation: "learner_doc_checklist"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "enrollments"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_enrollment_id_fkey"
            columns: ["enrollment_id"]
            isOneToOne: false
            referencedRelation: "v_learner_progress"
            referencedColumns: ["enrollment_id"]
          },
          {
            foreignKeyName: "reminders_module_id_fkey"
            columns: ["module_id"]
            isOneToOne: false
            referencedRelation: "modules"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reminders_org_id_fkey"
            columns: ["org_id"]
            isOneToOne: false
            referencedRelation: "organizations"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Functions: {
      accept_org_invite: { Args: { _token_hash: string }; Returns: Json }
      are_blocking_docs_validated: {
        Args: { p_enrollment_id: string }
        Returns: boolean
      }
      attach_user_to_org: {
        Args: { p_role?: string; p_user_id: string }
        Returns: Json
      }
      cancel_reminder: { Args: { p_reminder_id: string }; Returns: Json }
      check_and_issue_certificate: {
        Args: { p_enrollment_id: string }
        Returns: Json
      }
      create_enrollment_and_set_active: {
        Args: { p_formation_id: string }
        Returns: string
      }
      create_enrollment_for_user: {
        Args: { p_formation_id: string; p_user_id: string }
        Returns: string
      }
      create_remediation_quiz: {
        Args: { p_count?: number; p_from_attempt_id: string }
        Returns: string
      }
      finalize_document_job: {
        Args: {
          p_error_code?: string
          p_error_message?: string
          p_job_id: string
          p_output_path: string
          p_status?: string
        }
        Returns: undefined
      }
      fix_generate_missing_exams: {
        Args: {
          p_duration_min?: number
          p_max_attempts?: number
          p_pass_score?: number
          p_question_count?: number
        }
        Returns: Json
      }
      fix_issue_missing_certificates: { Args: never; Returns: Json }
      fix_run_seed: { Args: never; Returns: Json }
      get_access_status: { Args: never; Returns: Json }
      get_active_enrollment_id: { Args: never; Returns: string }
      get_platform_health: { Args: never; Returns: Json }
      get_submission_signed_url: { Args: { p_item_id: string }; Returns: Json }
      get_user_email: { Args: { p_user_id: string }; Returns: string }
      get_user_org_id: { Args: { _user_id: string }; Returns: string }
      get_user_qcm_errors: {
        Args: { p_limit?: number; p_mode?: string }
        Returns: Json
      }
      get_user_role: {
        Args: { _user_id: string }
        Returns: Database["public"]["Enums"]["app_role"]
      }
      grade_exam_attempt: { Args: { p_attempt_id: string }; Returns: Json }
      grade_qcm_attempt: { Args: { p_attempt_id: string }; Returns: Json }
      has_org_role: {
        Args: { _org_id: string; _role: string; _user_id: string }
        Returns: boolean
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_access_allowed: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_cohort_member: {
        Args: { _cohort_id: string; _role?: string; _user_id: string }
        Returns: boolean
      }
      is_member_access_active: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_admin: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      is_org_billing_active: { Args: { _org_id: string }; Returns: boolean }
      is_org_member: {
        Args: { _org_id: string; _user_id: string }
        Returns: boolean
      }
      list_orphan_profiles: {
        Args: never
        Returns: {
          created_at: string
          first_name: string
          last_name: string
          phone: string
          user_id: string
        }[]
      }
      mark_stale_document_jobs: {
        Args: { timeout_minutes?: number }
        Returns: number
      }
      reactivate_member: {
        Args: { p_note?: string; p_org_id: string; p_user_id: string }
        Returns: Json
      }
      reactivate_organization: {
        Args: { p_note?: string; p_org_id: string }
        Returns: Json
      }
      reject_checklist_item: {
        Args: { p_item_id: string; p_reason: string }
        Returns: Json
      }
      remove_org_member: {
        Args: { p_note?: string; p_org_id: string; p_user_id: string }
        Returns: Json
      }
      resolve_reminder: { Args: { p_reminder_id: string }; Returns: Json }
      retry_failed_document_jobs: {
        Args: {
          p_context_type: string
          p_prospect_id?: string
          p_session_id?: string
          p_user_id?: string
        }
        Returns: number
      }
      revoke_certificate: {
        Args: { p_certificate_id: string; p_reason?: string }
        Returns: Json
      }
      seed_t3p_formations_for_org: { Args: never; Returns: Json }
      set_active_enrollment: {
        Args: { p_enrollment_id: string }
        Returns: Json
      }
      set_active_org: { Args: { _org_id: string }; Returns: Json }
      start_exam_attempt: { Args: { p_exam_id: string }; Returns: string }
      start_qcm_attempt: { Args: { p_quiz_id: string }; Returns: string }
      suspend_member: {
        Args: {
          p_note?: string
          p_org_id: string
          p_reason?: string
          p_until?: string
          p_user_id: string
        }
        Returns: Json
      }
      suspend_organization: {
        Args: {
          p_grace_days?: number
          p_note?: string
          p_org_id: string
          p_reason?: string
        }
        Returns: Json
      }
      toggle_strict_mode: { Args: { p_enabled: boolean }; Returns: Json }
      validate_checklist_item: { Args: { p_item_id: string }; Returns: Json }
    }
    Enums: {
      app_role: "apprenant" | "formateur" | "admin" | "super_admin"
      formation_type: "taxi" | "vtc" | "vmdtr"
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
      app_role: ["apprenant", "formateur", "admin", "super_admin"],
      formation_type: ["taxi", "vtc", "vmdtr"],
    },
  },
} as const
