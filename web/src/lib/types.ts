export type ProfileRow = {
  id: string;
  display_name: string | null;
  first_name: string | null;
  last_name?: string | null;
  nickname: string | null;
  avatar_path?: string | null;
  is_child: boolean;
  is_staff?: boolean;
  age_confirmed_at: string | null;
  plan: string;
  member_number: string;
};

export type FamilySeats = {
  household_active?: boolean;
  included?: number;
  extra_active?: number;
  extra_paused?: number;
  total?: number;
  paused_members?: number;
};

export type StorageSummary = {
  bytes_used?: number;
  capacity_bytes?: number;
  own_bytes_used?: number;
  pool_role?: string;
  effective_plan?: string;
  cloud_sync?: boolean;
};

export type SubscriptionRow = {
  subscription_id?: string;
  product_id?: string;
  quantity?: number;
  status?: string;
  amount_cents_monthly?: number;
  current_period_end?: string | null;
  source?: string | null;
};

export type Household = {
  role: string;
  head_id: string | null;
  head_display_name: string | null;
  plan: string;
  effective_plan: string;
  cloud_sync: boolean;
  family_seats: FamilySeats | null;
  storage: StorageSummary | null;
  subscriptions: SubscriptionRow[];
  members: unknown[];
};

export type PlanStatus = {
  plan: string;
  title: string;
  unlock_all: boolean;
  cloud_sync: boolean;
  household: boolean;
  business: boolean;
  pet_slots: number;
  pet_unlimited: boolean;
  plant_slots: number;
  plant_unlimited: boolean;
  storage_bytes: number;
  included_keys: number;
  history_days: number;
};

export type FamilyPowers = {
  in_family: boolean;
  is_head?: boolean;
  can_manage?: boolean;
};

export type PetRow = {
  id: string;
  name: string;
  kind: string | null;
  type: string | null;
  animal_type_id?: string | null;
  species_id?: string | null;
  common_name: string | null;
  scientific_name: string | null;
  breed: string | null;
  sex: string | null;
  birthday: string | null;
  weight: string | null;
  head_count: number | null;
  status: string | null;
  archived: boolean | null;
  deceased: boolean | null;
  photo_thumb_path: string | null;
  photo_display_path: string | null;
  location_id: string | null;
  area_id: string | null;
  is_stub: boolean;
  is_epet: boolean;
  server_purged_at: string | null;
  merged_into: string | null;
  animal_group: string;
  profile_fields: Record<string, unknown>;
  care_facts: Record<string, unknown> | null;
  pet_code: string | null;
  owner_name: string | null;
  owner_user_id?: string | null;
  owner_is_family?: boolean | null;
  user_id?: string | null;
  created_at?: string | null;
  payload?: Record<string, unknown> | null;
};

export type CarePlanRow = {
  id: string;
  pet_id: string | null;
  kind: string;
  title: string;
  dosage: string | null;
  hour: number | null;
  minute: number | null;
  repeat: string;
  repeat_interval: number;
  weekdays: number;
  until_at: string | null;
  calendar_on: boolean;
  created_at: string;
  window_start: string | null;
  window_end: string | null;
  icon: string;
  color: string;
  times_per_period: number;
  timed: boolean;
  if_missed: string;
  after_unit: string | null;
  first_due: string | null;
  area_id: string | null;
  planting_id: string | null;
  assignee_id?: string | null;
  assignee_kid_key_id?: string | null;
  harvest_item_id?: string | null;
  harvest_qty?: number | null;
  notify_on?: boolean | null;
  batch_id?: string | null;
  batch_label?: string | null;
  medication_id?: string | null;
  user_id?: string | null;
};

export type CalendarEventRow = {
  id: string;
  summary: string;
  description: string;
  location: string;
  event_type: string;
  icon: string;
  color: string;
  all_day: boolean;
  starts_at: string;
  ends_at: string | null;
  time_zone: string;
  rrule: string;
  reminders?: { method?: string; minutes?: number }[] | null;
  deleted_at: string | null;
};

export type PetLogRow = {
  id: string;
  pet_id: string | null;
  kind: string;
  body: string;
  happened_at: string;
  deleted_at: string | null;
  data?: { plan_id?: string; action?: string; due_at?: string } | null;
  review_status?: string | null;
  author_user_id?: string | null;
  author?: string | null;
};

export type HealthRow = {
  id: string;
  pet_id: string;
  kind: string;
  title: string;
  given_on: string;
  next_due: string | null;
  product: string;
  lot: string;
  vet_name: string;
  result: string;
  note: string;
  deleted_at: string | null;
};

export type PlaceName = { id: string; name: string; userId?: string | null; locationId?: string | null };
