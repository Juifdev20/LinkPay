-- ============================================================================
-- 098_site_web.sql — Site vitrine ScanLinkPay : tout ce que le site affiche se règle depuis le portail Super Admin.
--
-- (Cahier des charges du site, §14) Aucune valeur qui change dans le temps n'est écrite dans le site : liens et versions à
-- télécharger, boutiques, interrupteurs « Disponible / Bientôt », bandeau d'information, état des services, FAQ, boîte de
-- réception. Brouillon → aperçu → publication, avec retour à la version précédente.
--
--   * site_content          — un réglage par clé (availability, stores, banner, status, texts, company) : version publiée,
--                             brouillon, numéro de version
--   * site_content_history  — chaque publication / retour arrière (ajout seul)
--   * site_releases         — versions téléchargeables (Android, Windows), empreinte SHA-256, ancienne version conservée
--   * site_faq              — questions fréquentes par profil
--   * site_messages         — contact, demandes de démonstration, newsletter
--   * site_downloads        — un téléchargement = une ligne (statistiques)
--
-- Sécurité : RLS activée SANS politique : seul le serveur (service_role) lit et écrit. La lecture publique passe par l'API
-- (limitée en débit, sans donnée personnelle ni secret). Aucun mot de passe, jeton ou clé ne se règle ici.
-- À exécuter une fois dans l'éditeur SQL de Supabase (d'abord « LinkPay Test »). Rejouable.
-- ============================================================================

CREATE TABLE IF NOT EXISTS site_content (
  key TEXT PRIMARY KEY CHECK (key IN ('availability', 'stores', 'banner', 'status', 'texts', 'company')),
  published JSONB,
  draft JSONB,
  version INT NOT NULL DEFAULT 0,
  published_at TIMESTAMPTZ,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS site_content_history (
  id BIGSERIAL PRIMARY KEY,
  key TEXT NOT NULL,
  version INT NOT NULL,
  value JSONB,
  action TEXT NOT NULL CHECK (action IN ('publish', 'rollback')),
  changed_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_site_content_history_key ON site_content_history(key, version DESC);

CREATE OR REPLACE FUNCTION public.site_content_history_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'Journal du site : en ajout seul';
END $$;
DROP TRIGGER IF EXISTS trg_site_content_history_append_only ON site_content_history;
CREATE TRIGGER trg_site_content_history_append_only BEFORE UPDATE OR DELETE ON site_content_history
  FOR EACH ROW EXECUTE FUNCTION public.site_content_history_append_only();

CREATE TABLE IF NOT EXISTS site_releases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  platform TEXT NOT NULL CHECK (platform IN ('android', 'windows')),
  version TEXT NOT NULL CHECK (BTRIM(version) <> ''),
  release_date DATE NOT NULL DEFAULT CURRENT_DATE,
  size_label TEXT,
  url TEXT NOT NULL CHECK (url ~ '^https://'),
  sha256 TEXT CHECK (sha256 IS NULL OR sha256 ~ '^[a-f0-9]{64}$'),
  notes TEXT,
  published BOOLEAN NOT NULL DEFAULT FALSE,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (platform, version)
);
CREATE INDEX IF NOT EXISTS idx_site_releases_platform ON site_releases(platform, release_date DESC);

CREATE TABLE IF NOT EXISTS site_faq (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  profile TEXT NOT NULL CHECK (BTRIM(profile) <> ''),
  question TEXT NOT NULL CHECK (BTRIM(question) <> ''),
  answer TEXT NOT NULL CHECK (BTRIM(answer) <> ''),
  position INT NOT NULL DEFAULT 0,
  published BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_site_faq_profile ON site_faq(profile, position);

CREATE TABLE IF NOT EXISTS site_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  kind TEXT NOT NULL CHECK (kind IN ('contact', 'demo', 'newsletter')),
  name TEXT NOT NULL,
  reach TEXT NOT NULL,
  sector TEXT,
  stations TEXT,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'handled')),
  note TEXT,
  handled_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_site_messages_status ON site_messages(status, created_at DESC);

CREATE TABLE IF NOT EXISTS site_downloads (
  id BIGSERIAL PRIMARY KEY,
  platform TEXT NOT NULL CHECK (platform IN ('android', 'windows')),
  version TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_site_downloads_created ON site_downloads(created_at DESC);

ALTER TABLE site_content ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_content_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_releases ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_faq ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE site_downloads ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON site_content, site_content_history, site_releases, site_faq, site_messages, site_downloads FROM PUBLIC, anon, authenticated;
GRANT ALL ON site_content, site_content_history, site_releases, site_faq, site_messages, site_downloads TO service_role;
GRANT USAGE, SELECT ON SEQUENCE site_content_history_id_seq, site_downloads_id_seq TO service_role;
