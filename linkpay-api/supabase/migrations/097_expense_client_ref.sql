-- 091 — Dépense de caisse saisie hors ligne : identifiant d'appareil (client_ref) pour ne l'enregistrer qu'une fois.
-- Rejouable. Ne touche à aucun solde ni écriture d'argent.
ALTER TABLE organization_expenses ADD COLUMN IF NOT EXISTS client_ref TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS uq_org_expenses_client_ref ON organization_expenses (merchant_id, client_ref) WHERE client_ref IS NOT NULL;
