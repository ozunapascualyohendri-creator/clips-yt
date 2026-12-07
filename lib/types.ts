export type Clip = {
  id: string;
  user_id?: string | null;
  video_id: string;
  video_url: string;
  video_title: string | null;
  start_sec: number;
  end_sec: number;
  label: string | null;
  created_at: string;
};

export type NewClip = Omit<Clip, "id" | "created_at" | "user_id">;
