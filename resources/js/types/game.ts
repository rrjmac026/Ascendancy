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

export type MapDistrict = {
    slug: string;
    name: string;
    map_x: number | null;
    map_y: number | null;
    map_radius: number | null;
    controller?: { name: string; points: number } | null;
    contested?: boolean;
};

export type MapLocation = {
    owner_name?: string | null;
    owner_kind?: 'player' | 'faction' | null;
    purpose?: 'hq' | 'business' | 'home' | null;
    id?: number;
    price?: number | null;
    capacity?: number | null;
    is_mine?: boolean;
    slug: string;
    name: string;
    type: string;
    district_slug: string;
    is_open: boolean;
    is_my_home?: boolean;
    others_live_here?: boolean;
    residents?: number;
    faction_slug?: string | null;
    faction_members?: number | null;
    map_x: number | null;
    map_y: number | null;
};

export type FactionKind = 'civilian' | 'government' | 'police' | 'gang' | 'business';

/** How many cosmetic walkers to show per faction kind. */
export type DotCounts = Partial<Record<FactionKind, number>>;


export type ActiveConflict = {
    id: number;
    district_slug: string;
    label?: string;
    attacker_name: string;
    defender_name: string;
    phase: 'preparation' | 'active' | 'ending' | 'resolved';
};

/** Factions (Phase 4). Money is in minor units. */
export type FactionSummary = {
    rank: number; // leaderboard position in the public view
    slug: string;
    name: string;
    type: string;
    type_label: string;
    description: string | null;
    members: number;
    wins: number;
    wars: number; // resolved wars fought
    win_rate: number | null; // percent, null = no resolved wars yet
    influence: number; // total district influence points
};

export type FactionMine = {
    faction_slug: string;
    faction_name: string;
    status: string; // 'pending' | 'active'
};

export type FactionTypeOption = { value: string; label: string };

export type FactionDetail = {
    slug: string;
    name: string;
    type: string;
    type_label: string;
    description: string | null;
    founder_name: string | null;
};

export type FactionMember = {
    membership_id: number;
    character_name: string;
    rank: string | null;
    level: number;
    is_me: boolean;
    joined_at: string | null;
};

export type FactionApplication = {
    membership_id: number;
    character_name: string;
    applied_at: string | null;
    via?: string | null;
};

export type FactionMe = {
    status: string | null; // 'pending' | 'active' | null
    rank: string | null;
    level: number;
    can_approve: boolean;
    can_kick: boolean;
    can_withdraw: boolean;
};

/** Businesses (Phase 3). Money is in minor units. */
export type BusinessSummary = {
    slug: string;
    name: string;
    type: string;
    type_label: string;
    description: string | null;
    location_name?: string | null; // the building it operates from, if any
    owner_name?: string | null;
    is_mine?: boolean;
};

export type BusinessTypeOption = { value: string; label: string };

/** A building the player owns for business use and that no business occupies yet. */
export type BusinessLocationOption = { id: number; name: string; district: string };

export type StockRow = { slug: string; name: string; quantity: number };

export type BusinessRecipe = {
    slug: string;
    name: string;
    duration_minutes: number;
    output_name: string;
    output_quantity: number;
    inputs: { name: string; qty: number; have: number }[];
};

export type BusinessCurrentJob = {
    recipe_name: string;
    output_name: string;
    output_quantity: number;
    due_at: string;
    seconds_remaining: number;
    blocked: boolean;
};

export type BusinessRecentJob = {
    id: number;
    recipe_name: string;
    output_name: string;
    output_quantity: number;
    processed_at: string | null;
};

/** Storefront and market (Phase 3). Money is in minor units. */
export type StorefrontRow = {
    slug: string;
    name: string;
    quantity: number;
    base_price: number;
    unit_price: number | null; // null = not for sale
    tradable: boolean;
};

export type MarketListing = {
    id: number;
    business_name: string;
    item_name: string;
    description: string | null;
    unit_price: number;
    available: number;
    is_mine: boolean;
};

/** Conflicts (Phase 6). */
export type ConflictFaction = { slug: string; name: string; stake?: number };

export type ConflictRow = {
    id: number;
    attacker: ConflictFaction;
    defender: ConflictFaction;
    district: string;
    phase: 'preparation' | 'active' | 'ending' | 'resolved';
    seconds_left: number;
    winner_name: string | null;
    upset: boolean;
};

export type ConflictDistrict = {
    slug: string;
    name: string;
    leaders: { faction_name: string; points: number }[];
    pays: { faction_name: string; amount: number } | null;
};

export type ConflictSummary = {
    outcome: 'attacker_victory' | 'defender_victory' | 'stalemate';
    upset: boolean;
    stake: number;
    attacker_power: number;
    defender_power: number;
    attacker_roster: number;
    defender_roster: number;
    attacker_chance: number | null;
    attacker_influence: number;
    defender_influence: number;
    influence_gain: number;
    influence_loss: number;
    top_character: string | null;
    top_power: number | null;
    participants: number;
    prize: { plunder: number; faction: number; leader: number; members: number };
};

export type ConflictOdds = { attacker: number; defender: number };

export type RosterMember = {
    character_id: number;
    name: string;
    status: 'in' | 'benched' | 'none';
    power: number;
    eligible: boolean;
    last_seen_at: string | null;
    inactive: boolean;
};

export type ConflictRoster = {
    side: 'attacker' | 'defender' | null;
    is_leader?: boolean;
    eligible?: boolean;
    status?: 'in' | 'benched' | 'none';
    can_join?: boolean;
    can_withdraw?: boolean;
    my_power?: number;
    roster_count?: number;
    roster_max?: number;
    total_power?: number | null;
    members?: RosterMember[] | null;
};

export type ConflictDetail = {
    id: number;
    district: string;
    phase: 'preparation' | 'active' | 'ending' | 'resolved';
    seconds_left: number;
    attacker: { slug: string; name: string };
    defender: { slug: string; name: string };
    winner_name: string | null;
    summary: ConflictSummary | null;
};


export type ConflictContributor = {
    character_name: string;
    faction_name: string;
    points: number;
    actions: number;
    is_me: boolean;
};
/** Properties: buildings bought as a faction HQ or a business site. Money is in minor units. */
export type PropertyRow = {
    id: number;
    name: string;
    type: string;
    district: string;
    price: number;
    map_x: number | null;
    map_y: number | null;
    owner_name: string | null;
    owner_kind: 'player' | 'faction' | null;
    purpose: 'hq' | 'business' | 'home' | null;
    is_mine: boolean;
};

export type PropertyMe = {
    available: number;
    owned: number;
    max_owned: number;
    faction: { name: string; can_buy: boolean; treasury: number; has_hq: boolean } | null;
};

export type FactionRecord = {
    wins: number;
    losses: number;
    stalemates: number;
    total: number;
    win_rate: number | null;
    streak: number;
    as_attacker: { wins: number; losses: number };
    as_defender: { wins: number; losses: number };
};

export type FactionRecentWar = {
    id: number;
    opponent: string;
    district: string;
    role: 'attacker' | 'defender';
    result: 'win' | 'loss' | 'draw';
};

export type FactionDistrictHeld = { name: string; points: number; income: number };