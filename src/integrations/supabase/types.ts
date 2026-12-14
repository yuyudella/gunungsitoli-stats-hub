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
    PostgrestVersion: "17.1"
  }
  public: {
    Tables: {
      app_config: {
        Row: {
          key: string
          updated_at: string
          updated_by: string | null
          value: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Update: {
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: string | null
        }
        Relationships: []
      }
      config_history: {
        Row: {
          changed_at: string
          changed_by: string | null
          id: number
          key: string
          new_value: string | null
          old_value: string | null
        }
        ComputedFields: never
        Insert: {
          changed_at?: string
          changed_by?: string | null
          id?: number
          key: string
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          changed_at?: string
          changed_by?: string | null
          id?: number
          key?: string
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: []
      }
      kegiatan: {
        Row: {
          deadline: string | null
          keterangan: string | null
          last_update: string | null
          level_wilayah: string | null
          nama: string | null
          penanggung_jawab: string | null
          spreadsheet_id: string
          status: string | null
          tahun: number | null
          tanggal_mulai: string | null
          target: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          deadline?: string | null
          keterangan?: string | null
          last_update?: string | null
          level_wilayah?: string | null
          nama?: string | null
          penanggung_jawab?: string | null
          spreadsheet_id: string
          status?: string | null
          tahun?: number | null
          tanggal_mulai?: string | null
          target?: number | null
          updated_at?: string
        }
        Update: {
          deadline?: string | null
          keterangan?: string | null
          last_update?: string | null
          level_wilayah?: string | null
          nama?: string | null
          penanggung_jawab?: string | null
          spreadsheet_id?: string
          status?: string | null
          tahun?: number | null
          tanggal_mulai?: string | null
          target?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "kegiatan_spreadsheet_id_fkey"
            columns: ["spreadsheet_id"]
            isOneToOne: true
            referencedRelation: "spreadsheets"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          email: string
          id: string
          is_active: boolean
          nama_lengkap: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id: string
          is_active?: boolean
          nama_lengkap: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          is_active?: boolean
          nama_lengkap?: string
          updated_at?: string
        }
        Relationships: []
      }
      progress_petugas: {
        Row: {
          id: number
          keterangan: string | null
          nama_petugas: string | null
          no_hp: string | null
          persentase: number | null
          realisasi: number | null
          spreadsheet_id: string
          status: string | null
          tanggal_update: string | null
          target: number | null
          wilayah_tugas: string | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          keterangan?: string | null
          nama_petugas?: string | null
          no_hp?: string | null
          persentase?: number | null
          realisasi?: number | null
          spreadsheet_id: string
          status?: string | null
          tanggal_update?: string | null
          target?: number | null
          wilayah_tugas?: string | null
        }
        Update: {
          id?: number
          keterangan?: string | null
          nama_petugas?: string | null
          no_hp?: string | null
          persentase?: number | null
          realisasi?: number | null
          spreadsheet_id?: string
          status?: string | null
          tanggal_update?: string | null
          target?: number | null
          wilayah_tugas?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "progress_petugas_spreadsheet_id_fkey"
            columns: ["spreadsheet_id"]
            isOneToOne: false
            referencedRelation: "spreadsheets"
            referencedColumns: ["id"]
          },
        ]
      }
      progress_wilayah: {
        Row: {
          id: number
          keterangan: string | null
          last_update: string | null
          nama_wilayah: string | null
          persentase: number | null
          realisasi: number | null
          spreadsheet_id: string
          status: string | null
          target: number | null
        }
        ComputedFields: never
        Insert: {
          id?: number
          keterangan?: string | null
          last_update?: string | null
          nama_wilayah?: string | null
          persentase?: number | null
          realisasi?: number | null
          spreadsheet_id: string
          status?: string | null
          target?: number | null
        }
        Update: {
          id?: number
          keterangan?: string | null
          last_update?: string | null
          nama_wilayah?: string | null
          persentase?: number | null
          realisasi?: number | null
          spreadsheet_id?: string
          status?: string | null
          target?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "progress_wilayah_spreadsheet_id_fkey"
            columns: ["spreadsheet_id"]
            isOneToOne: false
            referencedRelation: "spreadsheets"
            referencedColumns: ["id"]
          },
        ]
      }
      spreadsheets: {
        Row: {
          created_at: string
          created_time: string | null
          id: string
          last_error: string | null
          last_synced_at: string | null
          modified_time: string | null
          name: string
          parents: Json | null
          status: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_time?: string | null
          id: string
          last_error?: string | null
          last_synced_at?: string | null
          modified_time?: string | null
          name: string
          parents?: Json | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_time?: string | null
          id?: string
          last_error?: string | null
          last_synced_at?: string | null
          modified_time?: string | null
          name?: string
          parents?: Json | null
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      sync_logs: {
        Row: {
          durasi_ms: number | null
          id: number
          jumlah_data: number | null
          jumlah_sheet: number | null
          pesan_error: string | null
          run_id: string
          spreadsheet_id: string | null
          spreadsheet_name: string | null
          status: string
          waktu: string
        }
        ComputedFields: never
        Insert: {
          durasi_ms?: number | null
          id?: number
          jumlah_data?: number | null
          jumlah_sheet?: number | null
          pesan_error?: string | null
          run_id: string
          spreadsheet_id?: string | null
          spreadsheet_name?: string | null
          status: string
          waktu?: string
        }
        Update: {
          durasi_ms?: number | null
          id?: number
          jumlah_data?: number | null
          jumlah_sheet?: number | null
          pesan_error?: string | null
          run_id?: string
          spreadsheet_id?: string | null
          spreadsheet_name?: string | null
          status?: string
          waktu?: string
        }
        Relationships: []
      }
      sync_state: {
        Row: {
          auto_interval_minutes: number
          id: number
          last_run_at: string | null
          last_run_id: string | null
          last_run_status: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_interval_minutes?: number
          id?: number
          last_run_at?: string | null
          last_run_id?: string | null
          last_run_status?: string | null
          updated_at?: string
        }
        Update: {
          auto_interval_minutes?: number
          id?: number
          last_run_at?: string | null
          last_run_id?: string | null
          last_run_status?: string | null
          updated_at?: string
        }
        Relationships: []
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
          role?: Database["public"]["Enums"]["app_role"]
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
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "pengguna"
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
      app_role: ["admin", "pengguna"],
    },
  },
} as const
