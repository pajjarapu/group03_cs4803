CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE CHECK (email = lower(email)),
  password_hash text NOT NULL,
  time_zone text NOT NULL,
  onboarding_complete boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  expires_at timestamptz NOT NULL
);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expiry_idx ON sessions (expires_at);

CREATE TABLE preferences (
  user_id uuid PRIMARY KEY REFERENCES users ON DELETE CASCADE,
  dietary text[] NOT NULL DEFAULT '{}',
  time_budget text NOT NULL DEFAULT '30 min',
  equipment text[],
  skill text NOT NULL DEFAULT 'Comfortable',
  goals text[] NOT NULL DEFAULT '{}'
);

CREATE TABLE ingredients (
  id text PRIMARY KEY,
  name text NOT NULL,
  category text NOT NULL CHECK (category IN ('Produce', 'Dairy & Eggs', 'Meat & Fish', 'Pantry')),
  sort_order integer NOT NULL
);

CREATE TABLE recipes (
  id text PRIMARY KEY,
  name text NOT NULL,
  minutes integer NOT NULL CHECK (minutes > 0),
  difficulty text NOT NULL CHECK (difficulty IN ('Easy', 'Medium')),
  rating real NOT NULL CHECK (rating BETWEEN 0 AND 5),
  rating_count integer NOT NULL CHECK (rating_count >= 0),
  pan_label text NOT NULL,
  tools text[] NOT NULL,
  cleanup_note text NOT NULL,
  steps text[] NOT NULL,
  sort_order integer NOT NULL
);

CREATE TABLE recipe_ingredients (
  recipe_id text NOT NULL REFERENCES recipes ON DELETE CASCADE,
  ingredient_id text NOT NULL REFERENCES ingredients,
  amount text NOT NULL,
  sort_order integer NOT NULL,
  PRIMARY KEY (recipe_id, ingredient_id)
);

CREATE TABLE pantry_items (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  ingredient_id text NOT NULL REFERENCES ingredients,
  status text NOT NULL CHECK (status IN ('have', 'low')),
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, ingredient_id)
);

CREATE TABLE hidden_recipes (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  recipe_id text NOT NULL REFERENCES recipes,
  hidden_at timestamptz NOT NULL,
  hidden_until timestamptz NOT NULL CHECK (hidden_until > hidden_at),
  PRIMARY KEY (user_id, recipe_id)
);

CREATE TABLE meal_logs (
  id uuid PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  recipe_id text NOT NULL REFERENCES recipes,
  recipe_name text NOT NULL,
  cooked_at timestamptz NOT NULL,
  cooked_on date NOT NULL,
  rating smallint CHECK (rating BETWEEN 1 AND 5),
  client_log_id uuid NOT NULL,
  request_fingerprint text NOT NULL,
  UNIQUE (user_id, client_log_id)
);
CREATE INDEX meal_logs_recent_idx ON meal_logs (user_id, cooked_at DESC, id DESC);
CREATE INDEX meal_logs_cooking_day_idx ON meal_logs (user_id, cooked_on);

CREATE TABLE meal_photos (
  meal_id uuid PRIMARY KEY REFERENCES meal_logs ON DELETE CASCADE,
  mime_type text NOT NULL CHECK (mime_type IN ('image/jpeg', 'image/png', 'image/webp')),
  bytes bytea NOT NULL CHECK (octet_length(bytes) BETWEEN 1 AND 2097152)
);

CREATE TABLE earned_achievements (
  user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
  achievement_id text NOT NULL,
  earned_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, achievement_id)
);
