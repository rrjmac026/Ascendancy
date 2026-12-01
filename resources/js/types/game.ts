/** Shapes of the props the Laravel controllers send to the game pages. */

export type Character = {
    id: number;
    name: string;
    status: string;
    energy: number;
    max_energy: number;
    city?: { id: number; name: string };
    district?: { id: number; name: string };
    stats?: Record<string, number>;
    created_at: string;
};

export type JobPositionBase = {
    id: number;
    slug: string;
    name: string;
    description: string | null;
    location?: string | null;
    wage: number; // minor units per shift
    shift_minutes: number;
    energy_cost: number;
    min_stats: Record<string, number>;
};

export type JobPosition = JobPositionBase & {
    eligible: boolean;
    missing_requirements: Record<string, { required: number; current: number }>;
};

export type Employment = {
    started_at: string;
    position: JobPositionBase;
};

export type ActivityPayload = {
    job_name?: string;
    wage?: number;
    stat?: string;
    gain?: number;
};

export type Activity = {
    id: number;
    type: string; // 'shift' | 'training'
    status: string;
    payload: ActivityPayload;
    starts_at: string;
    due_at: string;
    processed_at: string | null;
    seconds_remaining: number;
};

export type Wallet = {
    id: number;
    currency?: { code: string; symbol: string; minor_unit_digits: number };
    balance: number; // minor units
    reserved: number;
    available: number;
};

export type Transaction = {
    id: string;
    type: string;
    amount: number; // minor units
    from_wallet_id: number | null;
    to_wallet_id: number | null;
    reason: string | null;
    created_at: string;
};

export type Item = {
    slug: string;
    name: string;
    description: string | null;
    category: string;
    base_price: number;
    max_stack: number;
    is_tradable: boolean;
    usable: boolean;
    effects: Record<string, unknown>;
    cooldown_key: string | null;
    cooldown_seconds: number | null;
};

export type ShopListing = {
    item: Item;
    price: number; // minor units per unit
};
export type InventoryEntry = { item: Item; quantity: number };

export type Shop = {
    slug: string;
    name: string;
    description: string | null;
    is_open: boolean;
    location?: string | null;
    items?: ShopListing[];
};