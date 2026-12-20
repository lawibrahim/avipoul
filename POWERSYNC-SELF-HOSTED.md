# Installation de PowerSync Service en auto-hébergement

## Objet et portée

Ce document décrit, de bout en bout, l’installation d’une instance **PowerSync Service auto-hébergée** sur un serveur Ubuntu Server 24.04 LTS (64 bits), au moyen de Docker Compose. Il couvre uniquement l’infrastructure PowerSync :

- le **PostgreSQL source**, base canonique répliquée par PowerSync ;
- le **PostgreSQL de stockage** (bucket storage), base interne où le service prépare les données destinées aux clients ;
- le **PowerSync Service** lui-même (image `journeyapps/powersync-service`) ;
- le **tableau de bord auto-hébergé** (image `powersync/powersync-dashboard`), interface web d’administration accessible depuis un poste de travail via tunnel SSH ;
- les fichiers de configuration `service.yaml` et `sync-config.yaml` ;
- l’authentification des clients (jetons de développement, puis clés asymétriques en production) ;
- la validation, l’exploitation quotidienne, la sauvegarde, la restauration et le dépannage.

Les adresses IP utilisées dans les exemples (`192.168.1.15`) sont des exemples de réseau local : remplacez-les par l’adresse du serveur dans votre LAN. Tous les mots de passe des exemples sont des valeurs factices à remplacer par des secrets générés sur le serveur.

---

## 1. Vue d’ensemble de l’architecture

Une instance PowerSync auto-hébergée comporte **trois composants obligatoires**, auxquels s’ajoute un **conteneur d’administration optionnel** (le tableau de bord) :

```text
                    JWT (authentification des clients)
                                │
                                ▼
┌────────────────┐   réplication    ┌──────────────────────┐
│ PostgreSQL     │   logique (WAL)  │  PowerSync Service   │
│ source         │ ───────────────▶ │  :8080               │
│ 5432 (interne) │                  │  - API de             │
└────────────────┘                  │    synchronisation    │
                                    │  - API d’administration│
┌────────────────┐   buckets        │  - probes de santé    │
│ PostgreSQL de  │ ◀─────────────── └──────────┬───────────┘
│ stockage       │                             │ HTTPS/HTTP
│ 5432 (interne) │                             ▼
└────────────────┘                    clients (web, desktop, mobile)
```

| Composant | Rôle | Exposition réseau dans ce document |
|---|---|---|
| PostgreSQL source (`postgres-source`) | Base canonique lue par PowerSync via la réplication logique (WAL) | Aucune vers l’extérieur ; accès d’administration uniquement via `127.0.0.1:15432` sur le serveur |
| PostgreSQL de stockage (`postgres-storage`) | Stockage interne des « buckets » préparés pour les clients | Aucun port publié sur l’hôte ; uniquement le réseau Docker interne |
| PowerSync Service (`powersync`) | Réplique la source, sert les données aux clients authentifiés, expose les API d’administration et de diagnostic | Port `8080` publié sur l’adresse LAN du serveur uniquement |
| Tableau de bord (`dashboard`) | Interface web d’administration : santé de l’instance, édition des Sync Streams, test de synchronisation navigateur | Port `8090` lié à `127.0.0.1` par défaut sur le serveur ; accès depuis un autre poste par tunnel SSH (§ 9.6) |

Points essentiels à comprendre avant de commencer :

1. **PowerSync ne remplace pas la base source.** Il la lit en réplication logique et prépare des copies filtrées et horodatées (les « buckets ») dans la base de stockage. Les clients lisent et écrivent ensuite dans leur copie locale, puis les écritures remontent vers une API applicative séparée, qui valide et écrit dans la base source. Cette API d’écriture est hors du périmètre de ce document.
2. **La réplication logique est obligatoire.** Sans `wal_level = logical`, PowerSync ne peut pas suivre les écritures de la source.
3. **La publication PostgreSQL doit s’appeler `powersync`.** C’est une exigence du service.
4. **Le stockage PostgreSQL et la source PostgreSQL sont des serveurs distincts dans ce montage.** C’est le montage recommandé par la documentation officielle pour le mode manuel ; il isole les rôles et simplifie les sauvegardes.
5. **Le service est « config-managed » dans ce document** : sa configuration vit dans des fichiers montés dans le conteneur (`service.yaml`, `sync-config.yaml`). Pour appliquer un changement, on modifie les fichiers puis on redémarre le conteneur PowerSync. Le tableau de bord le détecte et refuse alors tout déploiement par son API : son éditeur sert à préparer un brouillon, à valider, puis à exporter le YAML à appliquer dans les fichiers (§ 9.6).
6. **Le tableau de bord n’a pas d’authentification propre.** Quiconque peut l’atteindre peut consulter l’état de l’instance et lancer un « reprocess » (réplication complète), coûteux en bande passante et en charge. Il requiert un PowerSync Service **v1.27.1 ou supérieur** et son propre jeton d’administration. C’est pourquoi ce document le lie à la boucle locale du serveur et l’utilise depuis un poste de travail par tunnel SSH, plutôt que de l’exposer directement sur le LAN.

## 2. Prérequis

### 2.1 Matériel et système

Valeurs indicatives, à ajuster selon la volumétrie :

- Ubuntu Server 24.04 LTS, architecture `x86_64` ou `arm64` ;
- au minimum 2 cœurs et 4 Go de RAM pour un premier déploiement ou un usage de petite volumétrie ;
- un espace disque suffisant pour la base source, la base de stockage **et** la rétention du WAL pendant les interruptions (voir § 11) ; compter au minimum 20 Go libres et surveiller la croissance ;
- un accès `sudo` sur le serveur ;
- une connectivité sortante du serveur vers les registres Docker et les dépôts Ubuntu, sauf si vous utilisez un miroir local ;
- l’heure du serveur synchronisée (NTP) : les jetons JWT portent des dates `iat`/`exp`, un décalage important invalide les jetons.

### 2.2 Contrôles préalables

```bash
hostname
lsb_release -d
df -h
free -h
# Ports que le montage va utiliser sur l’hôte
ss -ltnp '( sport = :8080 or sport = :8090 or sport = :15432 )'
# Docker déjà présent ?
docker --version 2>/dev/null || echo "Docker absent"
docker compose version 2>/dev/null || echo "Compose absent"
```

Si le port `8080` est déjà occupé par un service important, choisissez un autre port hôte dans `docker-compose.yml` (par exemple `18080:8080`) et adaptez toutes les URL en conséquence. Le port `8090` est celui du tableau de bord, lié à `127.0.0.1` uniquement : choisissez-en un autre en cas de conflit. Le port `15432` n’est utilisé que pour l’administration locale de la base source ; en cas de conflit, changez-le également.

## 3. Choix retenus dans ce document

| Sujet | Choix retenu | Alternative possible |
|---|---|---|
| Mode d’installation | Docker Compose manuel, fichiers versionnés et relus | Générateur automatique de la CLI PowerSync (`powersync init self-hosted` puis `powersync docker configure`), adapté au développement local |
| Moteur des deux bases | PostgreSQL 17, épinglé par version majeure | PostgreSQL 14 ou supérieur ; MongoDB est aussi supporté comme stockage, au prix d’un replica set à initialiser |
| Base source | Conteneur dédié `postgres-source`, créé pour l’instance | PostgreSQL existant sur l’hôte ou ailleurs (voir annexe B) |
| Publication | Liste explicite des tables répliquées | `FOR ALL TABLES` (développement uniquement : le service lit toutes les écritures de la publication, y compris les tables non synchronisées) |
| Authentification client | HS256 temporaire sur LAN uniquement, puis RS256/JWKS en production | `jwks_uri` pointant vers le serveur d’authentification applicatif |
| Transport | HTTP sur le LAN, `sslmode: disable` limité au réseau Docker interne | HTTPS via reverse proxy dès qu’il y a un accès Internet (voir § 11) |
| Tableau de bord | Conteneur dédié `powersync-dashboard`, lié à `127.0.0.1:8090`, accès depuis un autre poste par tunnel SSH | Liaison LAN directe déconseillée (aucune authentification propre ; voir § 9.6) ; passerelle authentifiante ou VPN pour un accès distant |

## 4. Installation de Docker Engine et du plugin Compose

Le dépôt officiel Docker pour Ubuntu 24.04 (« Noble ») est utilisé. Si des paquets Ubuntu non officiels (`docker.io`, `docker-compose-v2`, `docker-compose`, `podman-docker`, `containerd`, `runc`) sont déjà installés, retirez-les d’abord : ils peuvent entrer en conflit avec les paquets officiels.

```bash
sudo apt update
sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
```

Autoriser votre utilisateur à piloter Docker sans `sudo` :

```bash
sudo usermod -aG docker "$USER"
```

Déconnectez-vous puis reconnectez-vous en SSH pour que le nouveau groupe soit pris en compte. Attention : le groupe `docker` équivaut à un accès root sur la machine ; ne l’accordez qu’à des comptes de confiance.

Vérification :

```bash
docker --version
docker compose version
docker ps
systemctl is-enabled docker
```

Remarque pare-feu : les ports publiés par Docker contournent les règles `ufw` classiques. La protection repose donc ici sur le **liaison à une adresse précise** (`192.168.1.15:8080` plutôt que `8080` seul, qui écouterait sur toutes les interfaces). Si le pare-feu de l’hôte est actif, vérifiez aussi la chaîne `DOCKER-USER` d’Iptables pour filtrer le trafic publié par Docker.

## 5. Arborescence des fichiers et gestion des secrets

Arborescence retenue (le sous-dossier `powersync/` est celui attendu par la CLI PowerSync, ce qui rend les commandes `powersync validate`, `status` et `generate token` utilisables sans option supplémentaire) :

```text
/powersync-self-hosted/           ← répertoire de travail, par exemple ~/powersync-self-hosted
├── docker-compose.yml
├── .env                          ← secrets, jamais versionné ni copié hors du serveur
└── powersync/
    ├── service.yaml              ← configuration du service (secrets via !env)
    ├── sync-config.yaml          ← Sync Streams (données synchronisées vers les clients)
    └── cli.yaml                  ← créé par « powersync link », liaison CLI ↔ instance
```

Création du répertoire et des secrets. Générez chaque valeur sur le serveur et recopiez-la uniquement dans `.env` :

```bash
mkdir -p ~/powersync-self-hosted/powersync
cd ~/powersync-self-hosted

openssl rand -hex 24    # → SOURCE_PASSWORD          (mot de passe « postgres » de la source)
openssl rand -hex 24    # → STORAGE_PASSWORD         (mot de passe « postgres » du stockage)
openssl rand -hex 24    # → POWERSYNC_ROLE_PASSWORD  (rôle de réplication)
openssl rand -hex 24    # → STORAGE_USER_PASSWORD    (utilisateur du stockage interne)
openssl rand -hex 24    # → PS_ADMIN_TOKEN           (API d’administration / CLI)
openssl rand -hex 32    # → PS_DASHBOARD_TOKEN       (jeton propre au tableau de bord)
openssl rand -base64 32 | tr '+/' '-_' | tr -d '='   # → PS_HS256_SECRET (clé de développement, § 10)
```

Les mots de passe hexadécimaux ne contiennent que des caractères sûrs pour une URI de connexion, ce qui évite les problèmes d’encodage dans `service.yaml`.

Fichier `.env` (à adapter à votre réseau ; permissions restrictives) :

```dotenv
SOURCE_PASSWORD=<secret-genere-1>
STORAGE_PASSWORD=<secret-genere-2>
POWERSYNC_ROLE_PASSWORD=<secret-genere-3>
STORAGE_USER_PASSWORD=<secret-genere-4>
PS_ADMIN_TOKEN=<secret-genere-5>
PS_DASHBOARD_TOKEN=<secret-genere-6>
PS_HS256_SECRET=<secret-genere-7>

POWERSYNC_BIND_IP=192.168.1.15
```

```bash
chmod 600 .env
```

Règles de sécurité des fichiers :

- `.env` et tout fichier contenant un secret : `chmod 600`, sauvegardés éventuellement dans un coffre chiffré, jamais dans un dépôt Git, jamais affichés dans un journal ou un message.
- `service.yaml` ne contient **aucun secret en clair** dans ce montage : les valeurs sensibles sont référencées par la syntaxe `!env VARIABLE`, alimentée par l’environnement du conteneur (voir § 7).
- Ajoutez un `.gitignore` si ce répertoire est un jour placé dans un système de fichiers versionné :

```gitignore
.env
powersync/cli.yaml
backups/
```

## 6. Fichier `docker-compose.yml`

Version complète et commentée du montage. Quatre services, deux volumes nommés, le service PowerSync lié uniquement sur l’adresse LAN choisie, et le tableau de bord lié à la boucle locale du serveur (`127.0.0.1:8090`), à joindre depuis un autre poste par tunnel SSH (§ 9.6) :

```yaml
services:
  # ── PowerSync Service ──────────────────────────────────────────────
  powersync:
    image: journeyapps/powersync-service:latest
    container_name: powersync-service
    restart: unless-stopped
    depends_on:
      postgres-source:
        condition: service_healthy
      postgres-storage:
        condition: service_healthy
    command: ["start", "-r", "unified"]
    volumes:
      - ./powersync/service.yaml:/config/service.yaml
      - ./powersync/sync-config.yaml:/config/sync-config.yaml
    environment:
      POWERSYNC_CONFIG_PATH: /config/service.yaml
      # Les URI sont construites par Compose à partir de .env ;
      # service.yaml les référence par !env, sans secret en clair.
      PS_SOURCE_URI: postgresql://powersync_role:${POWERSYNC_ROLE_PASSWORD}@postgres-source:5432/powersync_source
      PS_STORAGE_URI: postgresql://powersync_storage_user:${STORAGE_USER_PASSWORD}@postgres-storage:5432/powersync_storage
      PS_ADMIN_TOKEN: ${PS_ADMIN_TOKEN}
      PS_DASHBOARD_TOKEN: ${PS_DASHBOARD_TOKEN}
      PS_HS256_SECRET: ${PS_HS256_SECRET}
    ports:
      # Liaison sur l’adresse LAN uniquement, jamais sur toutes les interfaces.
      - "${POWERSYNC_BIND_IP}:8080:8080"
    healthcheck:
      test: ["CMD", "node", "-e", "fetch('http://localhost:8080/probes/liveness').then(r => r.ok ? process.exit(0) : process.exit(1)).catch(() => process.exit(1))"]
      interval: 10s
      timeout: 3s
      retries: 12

  # ── Tableau de bord auto-hébergé (interface web d’administration) ──
  # Requiert un PowerSync Service v1.27.1 ou supérieur (§ 1, point 6).
  # Aucune authentification propre : lié à la boucle locale par défaut,
  # à joindre depuis un poste de travail par tunnel SSH (§ 9.6).
  dashboard:
    image: powersync/powersync-dashboard:latest
    container_name: powersync-dashboard
    restart: unless-stopped
    depends_on:
      - powersync
    ports:
      - "127.0.0.1:8090:8080"
    environment:
      # URL vue par le conteneur dashboard pour joindre l’API Admin
      # du service : le nom de service Compose, pas « localhost ».
      POWERSYNC_API_URL: http://powersync:8080
      # URL vue par le navigateur du poste de travail (via le tunnel SSH,
      # le navigateur se connecte à localhost:8080 sur son propre poste).
      POWERSYNC_INSTANCE_URL: http://localhost:8080
      POWERSYNC_API_TOKEN: ${PS_DASHBOARD_TOKEN:?Set PS_DASHBOARD_TOKEN in .env}
    read_only: true
    tmpfs:
      - /tmp
    cap_drop:
      - ALL
    security_opt:
      - no-new-privileges:true

  # ── PostgreSQL source (répliqué par PowerSync) ─────────────────────
  postgres-source:
    image: postgres:17
    container_name: powersync-postgres-source
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: "${SOURCE_PASSWORD:?SOURCE_PASSWORD is required}"
      POSTGRES_DB: powersync_source
    # wal_level=logical est indispensable ; les seuils de slots/senders
    # couvrent une instance de petite taille, à ajuster en production.
    command: ["postgres",
              "-c", "wal_level=logical",
              "-c", "max_replication_slots=10",
              "-c", "max_wal_senders=10",
              "-c", "max_worker_processes=10"]
    volumes:
      - source_data:/var/lib/postgresql/data
    ports:
      # Administration uniquement depuis le serveur lui-même (boucle locale).
      - "127.0.0.1:15432:5432"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d powersync_source"]
      interval: 5s
      timeout: 5s
      retries: 5

  # ── PostgreSQL de stockage interne (buckets) ───────────────────────
  postgres-storage:
    image: postgres:17
    container_name: powersync-postgres-storage
    restart: unless-stopped
    environment:
      POSTGRES_USER: postgres
      POSTGRES_PASSWORD: "${STORAGE_PASSWORD:?STORAGE_PASSWORD is required}"
      POSTGRES_DB: powersync_storage
    volumes:
      - storage_data:/var/lib/postgresql/data
    # Aucun port publié : accessible uniquement depuis le réseau Docker.
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U postgres -d powersync_storage"]
      interval: 5s
      timeout: 5s
      retries: 5

volumes:
  source_data:
  storage_data:
```

Points de vigilance :

- `journeyapps/powersync-service:latest` et `powersync/powersync-dashboard:latest` conviennent à une première installation. Dès la validation terminée, **épinglez les versions** (étiquette ou digest) pour rendre les mises à jour explicites et réversibles (voir § 12.4). Vérifiez la compatibilité : le tableau de bord exige un service v1.27.1 ou supérieur (champ `data.service.version` du diagnostic, § 9.3).
- Le conteneur `dashboard` suit le durcissement recommandé : système de fichiers en lecture seule, `/tmp` en tmpfs, toutes les capabilities retirées, `no-new-privileges`. Il n’écrit rien durablement ; aucun volume ne lui est donc associé.
- Le conteneur source passe `wal_level=logical` dès le premier démarrage : aucun redémarrage PostgreSQL n’est nécessaire pour l’activer.
- Les volumes nommés `source_data` et `storage_data` survivent à `docker compose down` ; ils ne sont détruits que par `docker compose down -v`.

## 7. Fichier `powersync/service.yaml`

Configuration principale du service. Les secrets y sont référencés par `!env` :

```yaml
_type: self-hosted

# Connexion à la base source (réplication logique)
replication:
  connections:
    - type: postgresql
      uri: !env PS_SOURCE_URI
      sslmode: disable            # réseau Docker interne uniquement

# Base de stockage interne des buckets
storage:
  type: postgresql
  uri: !env PS_STORAGE_URI
  sslmode: disable

# Port d’écoute du service dans le conteneur
port: 8080

# Configuration de synchronisation, dans un fichier séparé (recommandé)
sync_config:
  path: sync-config.yaml

# Authentification des clients (voir § 9)
client_auth:
  # Jetons de développement temporaires : LAN et POC uniquement.
  allow_temporary_tokens: true
  # Les jetons présentés par les clients doivent porter cet « aud ».
  audience: ['http://192.168.1.15:8080', 'http://localhost:8080']
  jwks:
    keys:
      - kty: oct                  # HS256 : clé partagée de développement
        alg: "HS256"
        k: !env PS_HS256_SECRET   # valeur base64url générée à l’étape 5
        kid: dev-key-1

# API d’administration (diagnostics, CLI, tableau de bord)
api:
  tokens:
    - !env PS_ADMIN_TOKEN
    - !env PS_DASHBOARD_TOKEN   # jeton propre au tableau de bord, distinct

# Vie privée : ne pas envoyer de métriques d’usage anonymisées
telemetry:
  disable_telemetry_sharing: true

# Journalisation
system:
  logging:
    level: info
```

Notes :

- `sslmode: disable` n’est acceptable **que** parce que les deux bases sont dans le même réseau Docker privé, jamais exposé. Pour une base source externe traversant un réseau non fiable, utilisez `verify-full` ou `verify-ca` avec les certificats appropriés.
- Si une version du service refusait la syntaxe `!env` sur un champ précis, remplacez ce champ par la valeur littérale correspondante, dans un fichier en `chmod 600`, et appliquez la même restriction qu’à `.env`.
- Le jeton `api.tokens` protège l’API d’administration (`/api/admin/v1/...`). Sans jeton configuré, toutes les requêtes d’administration sont rejetées. Donnez un jeton distinct à chaque outil (CLI, supervision, dashboard) afin de pouvoir révoquer l’un sans toucher aux autres.

## 8. Fichier `powersync/sync-config.yaml` et préparation des bases

### 8.1 Exemple minimal de Sync Streams

Cet exemple synchronise une table générique `exemples` vers tous les clients authentifiés. Remplacez-la par vos tables réelles, en listant explicitement les colonnes nécessaires (évitez `SELECT *` en production : il synchronise aussi les colonnes sensibles ou inutiles, par exemple un futur hash de mot de passe).

```yaml
config:
  edition: 3

streams:
  exemples:
    auto_subscribe: true
    query: SELECT id, libelle, valeur, updated_at FROM exemples
```

Concepts :

- `config.edition: 3` est la version actuelle du format.
- Un stream sans paramètre (`auto_subscribe: true`) concerne tous les utilisateurs authentifiés. Les streams filtrés par utilisateur utilisent des paramètres, par exemple `WHERE owner_id = auth.user_id()` avec la clause `auth.user_id()` alimentée par le claim `sub` du JWT ; la souscription du client doit alors passer la valeur correspondante. Commencez par le stream global pour valider l’infrastructure, puis filtrez.
- La table référencée doit exister dans la source avec les colonnes citées, sinon la validation de la configuration échoue (voir § 12).

### 8.2 Démarrage des bases uniquement

```bash
cd ~/powersync-self-hosted
set -a; . ./.env; set +a
docker compose config --quiet && echo "Compose valide"
docker compose up -d postgres-source postgres-storage
docker compose ps
```

Attendez que les deux conteneurs PostgreSQL soient `healthy` avant de continuer.

### 8.3 Préparation de la base source

Création de la table d’exemple, du rôle de réplication, de ses droits et de la publication. La publication ne réplique **que** la table `exemples` : ajoutez les autres tables explicitement au fur et à mesure.

```bash
docker compose exec -T postgres-source psql -U postgres -d powersync_source <<SQL
-- Table d’exemple (à remplacer par vos tables réelles)
CREATE TABLE IF NOT EXISTS public.exemples (
    id         text PRIMARY KEY,
    libelle    text NOT NULL,
    valeur     integer NOT NULL DEFAULT 0,
    updated_at timestamptz NOT NULL DEFAULT now()
);
INSERT INTO public.exemples (id, libelle, valeur)
VALUES ('00000000-0000-0000-0000-000000000001', 'Premier enregistrement', 1)
ON CONFLICT (id) DO NOTHING;

-- Rôle dédié à PowerSync : réplication + lecture seule
CREATE ROLE powersync_role WITH REPLICATION BYPASSRLS LOGIN PASSWORD '${POWERSYNC_ROLE_PASSWORD}';
GRANT SELECT ON ALL TABLES IN SCHEMA public TO powersync_role;
-- Lecture automatique sur les futures tables créées par « postgres »
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT ON TABLES TO powersync_role;

-- Publication : obligatoire, nommée « powersync », liste explicite recommandée
CREATE PUBLICATION powersync FOR TABLE public.exemples;
SQL
```

Vérifications immédiates :

```bash
docker compose exec -T postgres-source psql -U postgres -d powersync_source -c "SHOW wal_level;"
docker compose exec -T postgres-source psql -U postgres -d powersync_source -c "\dRp+ powersync"
```

`wal_level` doit valoir `logical`, et `\dRp+` doit lister `public.exemples`.

Remarques :

- `BYPASSRLS` permet au rôle de lire les tables protégées par Row-Level Security : c’est le comportement attendu pour un rôle de réplication PowerSync, mais il impose de ne jamais utiliser ce rôle ailleurs.
- Au-delà du schéma `public`, adaptez les `GRANT` et la publication aux schémas réellement utilisés, et n’accordez `SELECT` que sur les tables nécessaires.

### 8.4 Préparation de la base de stockage

Le service a besoin d’un utilisateur pouvant créer ses tables internes dans la base de stockage :

```bash
docker compose exec -T postgres-storage psql -U postgres -d powersync_storage -c \
  "CREATE USER powersync_storage_user WITH PASSWORD '${STORAGE_USER_PASSWORD}'; GRANT CREATE ON DATABASE powersync_storage TO powersync_storage_user;"
```

## 9. Démarrage du service et validation de l’installation

### 9.1 Démarrage séquencé

```bash
docker compose up -d powersync dashboard
docker compose ps
docker compose logs --tail=100 powersync
docker compose logs --tail=50 dashboard
```

### 9.2 Sondes de santé HTTP

```bash
curl -s -o /dev/null -w "startup  : %{http_code}\n" http://192.168.1.15:8080/probes/startup
curl -s -o /dev/null -w "liveness : %{http_code}\n" http://192.168.1.15:8080/probes/liveness
```

Réponses attendues : `200` = service démarré / vivant ; `400` = pas encore démarré ou pas vivant. Ces sondes ne donnent pas le détail des erreurs de réplication ; pour cela, utilisez le diagnostic complet ci-dessous. Utilisez l’adresse LAN du serveur (`192.168.1.15` dans l’exemple) : le service est lié à cette adresse (§ 6), pas à la boucle locale — seuls le tableau de bord (§ 9.6) et l’administration PostgreSQL (§ 6) écoutent sur `127.0.0.1`.

### 9.3 API de diagnostic (état détaillé)

L’instance expose une API de diagnostic protégée par le jeton `api.tokens` :

```bash
set -a; . ./.env; set +a
curl -s -X POST http://192.168.1.15:8080/api/admin/v1/diagnostics \
  -H "Authorization: Bearer ${PS_ADMIN_TOKEN}" | jq .
```

À contrôler dans la réponse :

- `data.service.version` : version du service en cours d’exécution ;
- `data.connections` : PowerSync atteint la base source sans erreur de connexion ;
- `data.active_sync_rules.errors` : doit être vide ;
- `data.active_sync_rules.connections[]` : `initial_replication_done` doit passer à `true`, `wal_status` ne doit pas valoir `lost`, `replication_lag_bytes` doit rester faible ;
- `data.deploying_sync_rules` : présent seulement pendant la première réplication d’une nouvelle configuration.

Si `jq` est absent : `sudo apt install -y jq`.

### 9.4 Validation par la CLI PowerSync (optionnel mais recommandé)

La CLI sert à valider les fichiers, lire le diagnostic et générer des jetons de développement. Elle requiert Node.js. Installation sur le serveur ou sur le poste d’administration qui détient une copie de `powersync/` :

```bash
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt install -y nodejs
npm install -g powersync

# Depuis le dossier contenant docker-compose.yml :
set -a; . ./.env; set +a
powersync link self-hosted --api-url http://192.168.1.15:8080
powersync validate
powersync status
```

`powersync link` crée `powersync/cli.yaml`. Le jeton d’administration est lu dans la variable `PS_ADMIN_TOKEN` de l’environnement.

### 9.5 Critères d’installation réussie

L’infrastructure est considérée comme installée lorsque **tous** les points suivants sont vrais :

1. `docker compose ps` montre les quatre conteneurs démarrés, les PostgreSQL `healthy` ;
2. les sondes `/probes/startup` et `/probes/liveness` répondent `200` ;
3. le diagnostic ne montre aucune erreur dans `active_sync_rules.errors`, la réplication initiale est terminée (`initial_replication_done: true`), et `data.service.version` est au moins `1.27.1` (exigence du tableau de bord) ;
4. la CLI `powersync validate` réussit et `powersync status` confirme l’instance joignable ;
5. le tableau de bord répond sur le serveur : `curl -s -o /dev/null -w "%{http_code}\n" http://127.0.0.1:8090/` renvoie `200`.

La synchronisation de bout en bout avec un client réel (connexion avec un jeton valide, téléchargement des données du stream) est l’étape suivante, côté application : un conteneur démarré ne prouve pas à lui seul le bon fonctionnement complet.

### 9.6 Accéder au tableau de bord depuis un poste de travail (tunnel SSH)

Le tableau de bord n’a **aucune page de connexion** : toute personne qui peut l’atteindre en réseau peut voir l’état de l’instance et lancer un « reprocess » complet (page *Settings*). Dans ce montage « config-managed », un déploiement de Sync Config depuis le tableau de bord est refusé par le service, mais pas le reprocess. Par défaut, le port `8090` n’est donc lié qu’à `127.0.0.1` sur le serveur : depuis un autre poste (par exemple un poste Windows du même LAN), on y accède par un **tunnel SSH**, sans rien exposer de plus sur le réseau.

Depuis le poste de travail, dans PowerShell (client OpenSSH fourni avec Windows), ouvrez le tunnel et **laissez la fenêtre ouverte** pendant l’usage du tableau de bord :

```powershell
ssh -L 8090:127.0.0.1:8090 -L 8080:<adresse-ip-du-serveur>:8080 <utilisateur>@<adresse-ip-du-serveur>
```

Exemple, à adapter à votre compte et à l’adresse du serveur :

```powershell
ssh -L 8090:127.0.0.1:8090 -L 8080:192.168.1.15:8080 lawi@192.168.1.15
```

Puis, dans le navigateur du poste de travail :

```text
http://localhost:8090
```

Notez que les cibles des deux transferts diffèrent volontairement : `127.0.0.1:8090` pour le tableau de bord, lié à la boucle locale du serveur ; `<adresse-ip-du-serveur>:8080` pour le service, lié à l’adresse LAN du serveur (§ 6). Le second transfert est nécessaire au « Sync Test » du tableau de bord : le navigateur s’y connecte en client PowerSync avec un JWT d’utilisateur. Or le Sync Test ne fonctionne que si le tableau de bord est ouvert en HTTPS ou à une adresse `localhost`/`127.0.0.1`, et il joint le service à l’URL `POWERSYNC_INSTANCE_URL` (`http://localhost:8080` dans le § 6) depuis le navigateur. Via le tunnel, les deux conditions sont satisfaites sans configuration supplémentaire.

Sur les pages du tableau de bord :

- ***Health*** : erreurs et avertissements du service, connectivité à la base source, activité de réplication, version de Sync Config active ou en déploiement (même information que le diagnostic du § 9.3, en forme graphique) ;
- ***Sync Streams*** : édition d’un brouillon de `sync-config.yaml` avec autocomplétion des tables et colonnes de la source, validation par le service, comparaison avec la version déployée. En mode « config-managed », le déploiement par l’API est refusé : téléchargez ou copiez le YAML validé, remplacez `powersync/sync-config.yaml` sur le serveur, puis `docker compose restart powersync` (§ 12.2) ;
- ***Sync Test*** : connexion d’un client dans le navigateur avec le JWT d’un utilisateur choisi, pour inspecter ce qu’il reçoit réellement et diagnostiquer une absence de données ;
- ***Read Setup* / *Write Setup*** : pages d’assistance générant le schéma client et le squelette d’intégration (authentification et téléversement des mutations) à partir de la configuration déployée ;
- ***Settings*** : bouton *Reprocess*, qui relance une réplication complète depuis la source et force tous les clients à re-télécharger leurs données. Action lourde : ne la lancez pas par curiosité.

**Alternative déconseillée — liaison LAN directe.** Si le tunnel SSH est impossible dans votre environnement, vous pouvez lier le tableau de bord à l’adresse LAN du serveur dans `docker-compose.yml` (`"${POWERSYNC_BIND_IP}:8090:8080"`), régler `POWERSYNC_INSTANCE_URL` sur `http://<adresse-du-serveur>:8080`, recréer le conteneur (`docker compose up -d dashboard`), puis ouvrir `http://<adresse-du-serveur>:8090` depuis le navigateur. Gardez en tête que : (1) n’importe quelle machine du LAN atteint alors l’administration, sans mot de passe ; (2) le Sync Test ne fonctionnera pas en HTTP non local (HTTPS ou `localhost` exigés). Pour un accès distant durable, la voie correcte est un reverse proxy HTTPS avec authentification (par exemple OAuth2 Proxy) ou un VPN, en authentifiant aussi les routes `/api` et en transmettant les en-têtes d’origine — jamais le port `8090` nu sur Internet.

## 10. Authentification des clients

PowerSync vérifie un JWT présenté par chaque client. Deux régimes coexistent : le développement temporaire, et la production.

### 10.1 Jetons de développement (LAN, POC uniquement)

La configuration du § 7 active déjà ce régime :

- clé partagée **HS256** (`PS_HS256_SECRET`), générée à l’étape 5 ;
- `allow_temporary_tokens: true` autorise les jetons temporaires générés par la CLI ;
- l’`audience` attendue est `http://192.168.1.15:8080` ou `http://localhost:8080` selon l’adresse utilisée par le client pour se connecter.

Génération d’un jeton (valide 12 heures) :

```bash
powersync generate token --subject=utilisateur-test
# Avec des claims supplémentaires, par exemple :
powersync generate token --subject=utilisateur-test --claim=roles='["lecteur"]'
```

Le `--subject` devient le claim `sub`, donc la valeur de `auth.user_id()` côté Sync Streams. Si vos streams sont filtrés par utilisateur, le sujet doit correspondre à un identifiant réellement présent dans les données (colonne `owner_id` ou équivalent).

Limites strictes du régime HS256 : secret partagé entre le service et le générateur de jetons, jetons temporaires, HTTP clair. **Jamais sur Internet, jamais en production.** Il sert à valider l’infrastructure sur un LAN de confiance.

### 10.2 Production : clés asymétriques RS256 et JWKS

En production, le service ne détient **que la clé publique** ; la clé privée reste sur le serveur d’authentification de l’application, seul habilité à émettre les JWT des utilisateurs.

Génération d’une paire de clés :

```bash
openssl genrsa -out cle-privee.pem 2048          # à conserver sur le serveur d’authentification, jamais ici
openssl rsa -in cle-privee.pem -pubout | npm exec -- pem-jwk   # affiche la clé publique au format JWK (champs n, e)
```

Dans `service.yaml`, remplacez le bloc HS256 par la clé publique, en ajoutant `kty: "RSA"`, `alg: "RS256"`, les champs `n` et `e`, et un `kid` unique :

```yaml
client_auth:
  audience: ['<AUDIENCE_EMISE_PAR_VOTRE_SERVEUR_D_AUTH>']
  jwks:
    keys:
      - kty: "RSA"
        alg: "RS256"
        n: "<MODULE_PUBLIC_JWK>"
        e: "AQAB"
        kid: "cle-2026-01"
```

Alternative préférée en production : ne pas figer les clés dans `service.yaml`, mais pointer vers l’endpoint JWKS du serveur d’authentification, ce qui permet la rotation sans redéploiement du service :

```yaml
client_auth:
  jwks_uri: https://<votre-serveur-d-auth>/.well-known/jwks.json
  audience: ['<AUDIENCE_EMISE_PAR_VOTRE_SERVEUR_D_AUTH>']
```

Rotation de clé : publiez temporairement les **deux** clés publiques (ancien `kid` retiré après expiration des jetons émis avec lui), émettez les nouveaux jetons avec le nouveau `kid`, puis retirez l’ancienne clé du `service.yaml` ou du JWKS.

## 11. Réseau, sécurité et exposition

### 11.1 Cartographie des ports

| Port hôte | Service | Liaison | Observation |
|---|---|---|---|
| `8080` | PowerSync Service | Adresse LAN du serveur (`${POWERSYNC_BIND_IP}`) | Port destiné aux clients et à l’administration (API) |
| `8090` | Tableau de bord | `127.0.0.1` uniquement sur le serveur | Aucune authentification propre : accès depuis un autre poste uniquement par tunnel SSH (§ 9.6) |
| `15432` | PostgreSQL source | `127.0.0.1` uniquement | Administration depuis le serveur ; jamais exposé au LAN ni à Internet |
| — | PostgreSQL de stockage | Aucun port publié | Réseau Docker interne uniquement |
| `5432` (interne) | Les deux PostgreSQL | Réseau Docker | Jamais publié tel quel sur l’hôte dans ce montage |

### 11.2 Transport chiffré

- `sslmode: disable` dans `service.yaml` ne concerne que les connexions **internes** au réseau Docker (service ↔ bases). Il ne protège ni les clients, ni l’administration.
- Sur un LAN de confiance et pour un POC, HTTP sur le port `8080` est acceptable.
- Dès qu’un accès depuis Internet (ou un réseau non fiable) est requis : placez un **reverse proxy HTTPS** (par exemple Caddy ou Nginx) devant le service, publiez uniquement le `443`, forcez TLS, et configurez les clients sur l’URL `https://…`. Le proxy peut aussi restreindre l’API d’administration aux réseaux de gestion.
- Dans tous les cas, **ne publiez jamais les ports PostgreSQL** vers l’extérieur.

### 11.3 Durcissement de base

- [ ] `.env` et tout fichier de secrets en `chmod 600`, hors dépôt Git ;
- [ ] un jeton d’administration distinct par outil (CLI, tableau de bord, supervision), jamais réutilisé comme secret client ;
- [ ] tableau de bord lié à `127.0.0.1` et atteint par tunnel SSH ; jamais publié nu sur le LAN ni sur Internet (passerelle authentifiante ou VPN pour un accès distant) ;
- [ ] `allow_temporary_tokens: false` et suppression de la clé HS256 en production ;
- [ ] authentification client en RS256/JWKS, audience stricte ;
- [ ] image PowerSync épinglée à une version précise ;
- [ ] télémétrie désactivée (`disable_telemetry_sharing: true`) si la confidentialité l’exige ;
- [ ] groupe `docker` réservé aux comptes de confiance ;
- [ ] sauvegardes testées (restauration réellement essayée, pas seulement réalisée).

## 12. Exploitation quotidienne

### 12.1 Commandes courantes

```bash
cd ~/powersync-self-hosted
docker compose ps                          # état des conteneurs
docker compose logs -f powersync            # journaux du service (Ctrl-C pour quitter)
docker compose logs -f dashboard            # journaux du tableau de bord
docker compose logs --tail=100 postgres-source
docker compose restart powersync            # recharge service.yaml et sync-config.yaml
docker compose up -d powersync dashboard    # après rotation de PS_DASHBOARD_TOKEN dans .env (les deux conteneurs partagent le jeton)
docker compose down                         # arrêt (les volumes sont conservés)
docker compose up -d                        # redémarrage complet
```

### 12.2 Modifier la configuration de synchronisation

La configuration est « config-managed » : les fichiers font foi, le service les relit à son démarrage.

1. Modifiez `powersync/sync-config.yaml` (ou `service.yaml`) ;
2. validez : `powersync validate` ;
3. redémarrez uniquement le service : `docker compose restart powersync` ;
4. contrôlez le diagnostic (§ 9.3) : la nouvelle configuration devient `active_sync_rules` après sa réplication initiale ; `deploying_sync_rules` montre l’état intermédiaire et les erreurs éventuelles.

### 12.3 Surveiller la réplication et le WAL

Points de surveillance :

- `docker compose logs powersync` : erreurs de connexion, de publication, de configuration ;
- diagnostic (§ 9.3) : `initial_replication_done`, `replication_lag_bytes`, `wal_status`, `safe_wal_size`, et les tableaux `errors[]` (un lag sans aucun commit reçu depuis plus de 5 minutes déclenche un avertissement, plus de 15 minutes une erreur fatale) ;
- dans la base source :

```sql
SELECT slot_name, active, restart_lsn, confirmed_flush_lsn
FROM pg_replication_slots;

SHOW max_slot_wal_keep_size;
```

Un slot de réplication inactif conserve le WAL : si le service reste arrêté longtemps sur une base source très active, le WAL retenu croît jusqu’à la limite `max_slot_wal_keep_size`, puis le slot est invalidé (`wal_status: lost`, erreur `PSYNC_S1146`). Le service repart alors sur une nouvelle réplication initiale. Dimensionnez `max_slot_wal_keep_size` et la durée d’indisponibilité acceptable en conséquence, et alertez sur `wal_status` et `safe_wal_size` depuis le diagnostic.

### 12.4 Mettre à jour le service

1. Sauvegardez les deux bases (§ 13) ;
2. notez la version en cours d’exécution : le diagnostic du § 9.3 expose `data.service.version` ;
3. choisissez les nouvelles étiquettes d’image dans `docker-compose.yml` (par exemple `journeyapps/powersync-service:1.x.y` et `powersync/powersync-dashboard:0.x.y` plutôt que `latest`), en vérifiant la compatibilité des versions (§ 9.5, point 3) ;
4. `docker compose pull powersync dashboard && docker compose up -d powersync dashboard` ;
5. revérifiez sondes et diagnostic (§ 9.2–9.3) ;
6. en cas de problème, restaurez l’ancienne étiquette dans `docker-compose.yml`, recréez le conteneur, et restaurez les sauvegardes si le schéma de stockage a évolué.

## 13. Sauvegarde et restauration

Sauvegardez **trois choses distinctes** : la base source (données canoniques), la base de stockage (buckets et état de réplication), et les fichiers de configuration — ces derniers sans les secrets, qui doivent être conservés séparément, par exemple dans un coffre chiffré.

### 13.1 Sauvegardes logiques

```bash
cd ~/powersync-self-hosted
mkdir -p backups

docker compose exec -T postgres-source pg_dump -U postgres -d powersync_source \
  > backups/powersync_source_$(date +%Y%m%d_%H%M).sql

docker compose exec -T postgres-storage pg_dump -U postgres -d powersync_storage \
  > backups/powersync_storage_$(date +%Y%m%d_%H%M).sql
```

Ajoutez une sauvegarde régulière (tâche cron ou systemd timer) et une copie hors du serveur. Une sauvegarde non testée n’existe pas : déroulez la procédure § 13.2 au moins une fois.

### 13.2 Procédure de restauration (nouveau serveur ou volumes perdus)

1. Installez Docker et recréez l’arborescence (§ 4–5), avec les **mêmes secrets** ou de nouveaux secrets consignés ;
2. démarrez uniquement les deux PostgreSQL : `docker compose up -d postgres-source postgres-storage` ;
3. restaurez la base source dans `powersync_source` (`psql`) et la base de stockage dans `powersync_storage` ;
4. réappliquez la préparation du § 8.3 (rôle, droits, publication) sur la source restaurée — le dump ne contient ni le rôle `powersync_role` ni, selon l’outil, la publication selon le contexte de restauration ;
5. démarrez le service et le tableau de bord : `docker compose up -d powersync dashboard` ;
6. validez sondes, diagnostic et CLI (§ 9) ; la première réplication repartira sur un snapshot complet si l’état de stockage restauré ne correspond plus au slot.

Destruction complète d’un montage de test : `docker compose down -v` supprime les deux volumes (toutes les données). À n’utiliser qu’après confirmation explicite et sauvegarde vérifiée.

## 14. Dépannage

| Symptôme | Cause probable | Action |
|---|---|---|
| Le conteneur PowerSync redémarre en boucle, journaux sur `wal_level` | La source n’est pas en réplication logique | `SHOW wal_level;` sur la source ; pour le conteneur du § 6, la commande force `logical` — vérifiez qu’elle est bien appliquée (`docker compose exec postgres-source psql -U postgres -d powersync_source -c "SHOW wal_level;"`) |
| Erreur de publication introuvable | La publication `powersync` n’existe pas sur la table concernée | Créez-la (§ 8.3) en listant toutes les tables des streams ; vérifiez avec `\dRp+ powersync` |
| `permission denied for table …` | Le rôle `powersync_role` n’a pas `SELECT` sur une table (ou un schéma autre que `public`) | `GRANT SELECT` explicite sur la table et ajout à la publication ; les `ALTER DEFAULT PRIVILEGES` ne couvrent que les tables créées ensuite par `postgres` |
| Échec d’authentification PostgreSQL du service | Mot de passe du rôle différent entre `.env` et base | Recréez ou modifiez le rôle avec le secret de `.env` (§ 8.3), puis recréez le conteneur PowerSync pour régénérer l’URI |
| `address already in use` sur `8080` | Un autre service occupe le port hôte | Choisissez un autre port hôte (§ 2.2) ou arrêtez le service concurrent après vérification |
| Erreur de validation de la Sync Config (table ou colonne manquante) | Le stream référence une table absente ou une colonne renommée | Corrigez `sync-config.yaml` pour aligner colonnes et types sur la source, validez (`powersync validate`), redémarrez le service (§ 12.2) ; les erreurs détaillées apparaissent dans `deploying_sync_rules.errors[]` du diagnostic |
| `PSYNC_S1146`, `wal_status: lost` | Slot de réplication invalidé (WAL purgé pendant une longue indisponibilité) | Relancez le service : il repart sur une réplication initiale ; augmentez `max_slot_wal_keep_size` et réduisez les indisponibilités (§ 12.3) |
| Sondes en `400` durablement | Service pas encore prêt ou bloqué au démarrage | Journaux du conteneur (`docker compose logs powersync`) puis diagnostic § 9.3 : la cause (connexion, rôle, publication, configuration) y est détaillée |
| Rejet de jetons clients (`401`/`403` côté client) | `kid` inconnu, `aud` différent, jeton expiré, horloge du serveur décalée | Vérifiez `kid` et `audience` du `service.yaml`, générez un jeton frais (§ 10.1), contrôlez l’heure du serveur (`timedatectl`) |
| `CREATE` refusé sur la base de stockage | L’utilisateur de stockage n’a pas le droit de créer ses tables | Réappliquez le `GRANT CREATE ON DATABASE` du § 8.4 |
| Tableau de bord inaccessible depuis le poste de travail | Le port `8090` est lié à `127.0.0.1` sur le serveur : sans tunnel SSH, le poste ne peut pas l’atteindre (comportement normal) | Ouvrez le tunnel SSH du § 9.6 depuis le poste, laissez la fenêtre ouverte, puis `http://localhost:8090` dans le navigateur |
| « Can't Reach the PowerSync Service » dans le tableau de bord | Le conteneur dashboard ne joint pas `POWERSYNC_API_URL` (service absent du réseau, mauvais nom, version antérieure à 1.27.1) | Vérifiez que le service s’appelle bien `powersync` dans le réseau Compose, que `POWERSYNC_API_URL` vaut `http://powersync:8080` (jamais `localhost`, qui désignerait le conteneur dashboard lui-même), et la version du service (§ 9.3) |
| Le conteneur dashboard sort en erreur au démarrage | Variable obligatoire manquante ou jeton invalide | `docker compose logs dashboard` : corrigez `POWERSYNC_API_URL`, `POWERSYNC_INSTANCE_URL` ou `PS_DASHBOARD_TOKEN` dans `.env`, puis recréez les deux conteneurs (`docker compose up -d powersync dashboard`) |
| Sync Test du tableau de bord ne se connecte pas | Tableau de bord ouvert en HTTP sur une adresse LAN (ni HTTPS, ni `localhost`) | Repassez par le tunnel SSH du § 9.6 (le navigateur voit alors `localhost`), ou servez le tableau de bord en HTTPS |

Commandes de premier diagnostic, dans l’ordre :

```bash
docker compose ps
docker compose logs --tail=200 powersync
curl -s -X POST http://192.168.1.15:8080/api/admin/v1/diagnostics \
  -H "Authorization: Bearer ${PS_ADMIN_TOKEN}" | jq '.data.active_sync_rules'
```

## 15. Liste de contrôle finale

### Installation validée

- [ ] Docker et Compose fonctionnels, groupe `docker` attribué avec discernement
- [ ] `.env` en `chmod 600`, secrets uniquement sur le serveur
- [ ] Les deux PostgreSQL `healthy`, `wal_level = logical` sur la source
- [ ] Publication `powersync` créée pour exactement les tables des streams
- [ ] Conteneur PowerSync démarré, sondes `200`, diagnostic sans erreur, réplication initiale terminée, version du service ≥ 1.27.1
- [ ] `powersync validate` et `powersync status` OK depuis la CLI
- [ ] Conteneur dashboard démarré ; page `http://127.0.0.1:8090/` en `200` sur le serveur et tableau de bord joignable depuis le poste de travail par tunnel SSH (§ 9.6), avec son jeton propre et distinct

### Avant toute exposition réelle

- [ ] Image épinglée à une version précise, procédure de mise à jour et de retour en arrière connues
- [ ] Authentification RS256 + JWKS (ou clés publiques épinglées), HS256 et jetons temporaires désactivés
- [ ] HTTPS via reverse proxy si accès depuis Internet ; aucun port PostgreSQL publié ; tableau de bord derrière une passerelle authentifiante ou un VPN pour tout accès distant (jamais exposé nu)
- [ ] Sauvegardes automatisées **et** restauration testée au moins une fois
- [ ] Supervision du diagnostic (erreurs, lag, `wal_status`) avec alertes

---

## Annexe A — Séquence complète récapitulative

```bash
# 1. Docker
sudo apt update && sudo apt install -y ca-certificates curl
sudo install -m 0755 -d /etc/apt/keyrings
sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
sudo chmod a+r /etc/apt/keyrings/docker.asc
echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu noble stable" | sudo tee /etc/apt/sources.list.d/docker.list >/dev/null
sudo apt update
sudo apt install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"   # puis déconnexion/reconnexion SSH

# 2. Dossier, secrets, fichiers (§ 5 à 8)
mkdir -p ~/powersync-self-hosted/powersync && cd ~/powersync-self-hosted
# ... générer les secrets, créer .env (chmod 600), docker-compose.yml,
#     powersync/service.yaml et powersync/sync-config.yaml ...

# 3. Bases et préparation
set -a; . ./.env; set +a
docker compose up -d postgres-source postgres-storage
# ... scripts SQL des § 8.3 et 8.4 ...

# 4. Service, tableau de bord et validation
docker compose up -d powersync dashboard
docker compose ps
curl -s http://192.168.1.15:8080/probes/liveness -o /dev/null -w "%{http_code}\n"
curl -s http://127.0.0.1:8090/ -o /dev/null -w "%{http_code}\n"
curl -s -X POST http://192.168.1.15:8080/api/admin/v1/diagnostics \
  -H "Authorization: Bearer ${PS_ADMIN_TOKEN}" | jq '.data.active_sync_rules'
powersync validate && powersync status
```

## Annexe B — Utiliser un PostgreSQL source existant (hors Docker)

Si la base source existe déjà (sur l’hôte ou sur une autre machine), ne démarrez pas le conteneur `postgres-source` du § 6 ; adaptez comme suit :

1. Activez la réplication logique et **redémarrez PostgreSQL** (opération avec indisponibilité, à planifier) :

```sql
ALTER SYSTEM SET wal_level = logical;
ALTER SYSTEM SET max_replication_slots = 10;
ALTER SYSTEM SET max_wal_senders = 10;
SHOW wal_level;   -- après redémarrage : « logical »
```

2. Créez le rôle, les droits et la publication comme au § 8.3, sur chaque schéma utilisé.
3. Rendez le conteneur PowerSync capable d’atteindre cette base :
   - même hôte Linux : ajoutez au service `powersync` du Compose `extra_hosts: ["host.docker.internal:host-gateway"]`, puis une URI vers `host.docker.internal:5432` ; vérifiez que PostgreSQL écoute sur une interface joignable depuis le réseau Docker (jamais exposée à Internet) ;
   - autre machine : URI vers son adresse privée, avec `sslmode: verify-full` (ou `verify-ca`) sur le réseau traversé.
4. Le reste du montage (stockage, service, validation) est inchangé. PostgreSQL 11 minimum est requis ; à partir de PostgreSQL 14, la source et le stockage peuvent aussi partager un même serveur (bases distinctes), mais le montage séparé reste recommandé.

## Annexe C — Références officielles

- PowerSync, « Self-Hosted Instance Configuration » : <https://docs.powersync.com/configuration/powersync-service/self-hosted-instances>
- PowerSync, « Source Database Setup » (PostgreSQL) : <https://docs.powersync.com/configuration/source-db/setup>
- PowerSync, « Run PowerSync Locally with Docker and the CLI » : <https://docs.powersync.com/tools/local-development>
- PowerSync, « Diagnostics » : <https://docs.powersync.com/maintenance-ops/self-hosting/diagnostics>
- PowerSync, « Health Checks » : <https://docs.powersync.com/maintenance-ops/self-hosting/healthchecks>
- PowerSync, « Self-Hosted Dashboard » : <https://docs.powersync.com/maintenance-ops/self-hosting/dashboard>
- PowerSync, « Development Tokens » : <https://docs.powersync.com/configuration/auth/development-tokens>
- PowerSync, « Feature Status » (maturité des SDK et du CLI) : <https://docs.powersync.com/resources/feature-status>
- Docker, « Install Docker Engine on Ubuntu » : <https://docs.docker.com/engine/install/ubuntu>

---

## Journal d'installation — serveur `datasas`, 2026-12-15

> Suivi tenu au fil de l'installation sur `datasas`. Ce journal retient les faits à ne pas oublier : versions, adresses, corrections apportées au guide et incidents rencontrés. **Aucun secret n'y est jamais consigné** : les valeurs sensibles vivent uniquement dans `~/powersync-self-hosted/.env` sur le serveur (permissions `600`). Ne jamais coller le contenu de `.env` dans un message, un journal ou un dépôt.
>
> Convention d'accompagnement, à appliquer à chaque étape : l'instruction indique toujours le répertoire de départ, le `cd` à exécuter pour y entrer, et le répertoire dans lequel rester ensuite (ou le `cd` pour en sortir). Le prompt du terminal confirme le répertoire courant : `lawi@datasas:~$` = racine du compte, `lawi@datasas:~/powersync-self-hosted$` = répertoire d'installation.

### État vérifié le 2026-12-15

- Serveur `datasas`, Ubuntu 24.04.5 LTS, architecture `x86_64`.
- Adresse LAN : `192.168.1.15` (interface `wlo1`), soit exactement l'adresse des exemples du présent document : aucun remplacement d'adresse n'est nécessaire dans `.env`, `service.yaml` ou les commandes `curl`.
- Disque : 457 Go au total, 408 Go libres. Mémoire : 7,6 GiB au total, 6,1 GiB disponibles.
- Horloge synchronisée (NTP), fuseau `Africa/Dakar`.
- Ports vérifiés libres avant installation : `8080`, `8090`, `15432`.

### Docker installé le 2026-12-15

- Docker Engine `29.10.2`, plugin Compose `v5.8.1`, service `docker` activé (`enabled`), dépôt officiel Docker pour Ubuntu 24.04 « Noble ».
- Correction par rapport au § 4 ci-dessus : le fichier de dépôt doit s'appeler `/etc/apt/sources.list.d/docker.list` et non `docker.sources`. Un fichier `.sources` est lu au format deb822 (`Types:`, `URIs:`, `Suites:`) ; y écrire la ligne classique `deb [arch=...] ...` provoque l'erreur « Ligne 1 mal formée ... (type) ». Le § 4 et l'annexe A ont été corrigés en conséquence le 2026-12-15.
- L'utilisateur `lawi` a été ajouté au groupe `docker` le 2026-12-15 ; le groupe est actif depuis la reconnexion SSH (`docker ps` fonctionne sans `sudo` depuis le poste de travail Windows).

### Fichier `.env` — incident du 2026-12-15 et règle à retenir

- Première génération tentée avec `printf '...%s\n' ...` copié depuis Windows PowerShell : le `\n` est devenu un `\n` littéral à deux caractères dans la commande exécutée sur le serveur. Résultat : un fichier `.env` de 522 octets sur une seule ligne physique, détecté par `awk` (`SOURCE_PASSWORD : 66 caracteres`, soit 48 caractères de secret + le `\n` littéral + la clé suivante). Ce fichier est abandonné et ne doit pas être utilisé.
- Règle retenue : générer `.env` avec `echo "CLE=valeur"` (le saut de ligne est ajouté par `echo`), sans aucun `\n` dans la commande, afin d'éviter tout problème d'échappement au copier-coller depuis Windows.
- Régénération validée le 2026-12-15 à 21:55 avec la méthode `echo` : 8 lignes (`wc -l .env` = 8), longueurs conformes (48, 48, 48, 48, 48, 64, 43 et 12 caractères), permissions `600`, fichier de 514 octets dans `~/powersync-self-hosted/.env`. À contrôler avec `awk -F= '{print $1 " : " length($2)}' .env` (longueurs uniquement, jamais les valeurs).
- Sauvegarde hors serveur réalisée par le propriétaire le 2026-12-15 : copie du contenu de `.env` dans un fichier `powersync_source.txt` déposé sur MEGA (contenu jamais consigné ici). Points à confirmer par le propriétaire : double authentification activée sur le compte MEGA et clé de récupération gardée hors MEGA, présence du fichier vérifiée dans MEGA, copie locale située sur le Bureau du poste Windows, dans un dossier non synchronisé vers le cloud : suppression locale sûre après vérification de la présence du fichier dans MEGA, corbeille vidée ensuite — confirmation de suppression restant à recevoir du propriétaire.

### Fichier `docker-compose.yml` validé le 2026-12-15

- Créé dans `~/powersync-self-hosted/docker-compose.yml` le 2026-12-15 à 21:57 (2930 octets), avec les quatre services du § 6 : `powersync`, `dashboard`, `postgres-source`, `postgres-storage`, et les deux volumes `source_data` et `storage_data`.
- Validation : `docker compose config --quiet` répond sans erreur (« Compose valide »). Ne jamais lancer `docker compose config` sans `--quiet` : la forme complète afficherait les secrets interpolés depuis `.env`.
- Les images `journeyapps/powersync-service:latest` et `powersync/powersync-dashboard:latest` sont temporaires, pour la première installation ; l'épinglage à des versions précises reste à faire après validation (§ 6, § 12.4, liste du § 15).
- Le collage du heredoc dans le terminal Windows a perturbé l'affichage écho pendant la saisie, mais le fichier relu par `cat` est complet et le contrôle Compose passe : à retenir, toujours relire le fichier créé et valider avec `--quiet` après un collage.

### Incident de répertoire à l'étape 5 — `service.yaml` et `sync-config.yaml`, 2026-12-15

- Pendant la création des fichiers du § 7, le répertoire courant n'était pas celui attendu : le prompt final était `lawi@datasas:/home$`, le sous-répertoire `~/powersync-self-hosted/powersync/` est apparu vide dans le listing, et les `cat powersync/service.yaml` ont échoué (« Aucun fichier ou dossier de ce nom »).
- La longue sortie provenait de `ls -R` exécuté depuis `/home` : `ls -R` liste récursivement tout ce qui se trouve sous le répertoire courant, il a donc traversé tout le compte, y compris les dossiers de projets affichés en lecture seule. Cette commande ne modifie ni ne supprime rien ; `cd ..` ne fait que remonter d'un niveau dans le shell.
- Règle renforcée à la suite de cet incident : repartir systématiquement d'une position connue (`cd ~` puis `pwd`) au début de chaque bloc, avant tout `cd` relatif.
- Résolution le 2026-12-15 à 22:05 : les fichiers ont été recréés au bon endroit et relus par `cat` — `~/powersync-self-hosted/powersync/service.yaml` (606 octets, références `!env` uniquement, aucun secret) et `~/powersync-self-hosted/powersync/sync-config.yaml` (132 octets, stream `exemples` en édition 3). Restait à supprimer les éventuelles copies créées hors répertoire lors de la première tentative, et à passer ces deux fichiers sans secret en permissions `644` pour la lecture par le conteneur.

### Démarrage des bases PostgreSQL (§ 8.2), 2026-12-15

- `docker compose up -d postgres-source postgres-storage` exécuté depuis `~/powersync-self-hosted` : image `postgres:17` téléchargée, volumes `source_data` et `storage_data` créés, réseau Compose créé, conteneurs `powersync-postgres-source` et `powersync-postgres-storage` démarrés, `docker compose config --quiet` valide. État `healthy` confirmé pour les deux PostgreSQL au contrôle suivant (`Up 3 minutes (healthy)`).
- Copies égarées de la première tentative de l'étape 5 localisées dans le compte : `/home/lawi/service.yaml` et `/home/lawi/sync-config.yaml` (aucun fichier dans `/home` lui-même). Les fichiers corrects sont bien `/home/lawi/powersync-self-hosted/powersync/service.yaml` et `sync-config.yaml` ; les copies égarées sont à supprimer par leurs chemins absolus.
- Permissions de `powersync/service.yaml` et `powersync/sync-config.yaml` passées à `644` (aucun secret dans ces fichiers) pour la lecture par le conteneur.
- Règle générale apprise sur cette installation : le copier-coller depuis Windows PowerShell double les antislashs (`\n` devient `\\n`, `\(` devient `\\(`), ce qui a cassé la première génération de `.env` puis les commandes `find ... \( ... \)`. Éviter tout antislash dans les commandes transmises : préférer `echo` à `printf '...\n'`, et des `find` séparés par nom plutôt que des `find` avec parenthèses échappées.

### Préparation des bases validée (§ 8.3 et § 8.4), 2026-12-15

- Copies égarées supprimées par leurs chemins absolus (`/home/lawi/service.yaml`, `/home/lawi/sync-config.yaml`) ; seuls subsistent `~/powersync-self-hosted/powersync/service.yaml` et `sync-config.yaml`, en permissions `644`.
- Base source `powersync_source` préparée : table `public.exemples` créée avec sa ligne de test (`INSERT 0 1`), rôle `powersync_role` créé (`REPLICATION BYPASSRLS`, mot de passe pris dans `.env` sur le serveur, jamais affiché), `GRANT SELECT` sur `public`, publication `powersync` créée pour `public.exemples` uniquement.
- Contrôles source : `wal_level` = `logical` ; `pg_publication_tables` pour `powersync` retourne exactement `public | exemples`. La requête SQL remplace le `\dRp+` du guide, évité à cause du doublement des antislashs au copier-coller.
- Base de stockage `powersync_storage` préparée : utilisateur `powersync_storage_user` créé avec `GRANT CREATE ON DATABASE`, rôle confirmé par requête sur `pg_roles`. Aucune donnée métier n'y est encore stockée : le service y créera ses tables internes à son premier démarrage.
- Les deux conteneurs PostgreSQL restent `healthy` après la préparation. Rappel des rôles : `powersync_source` est la base de référence lue en réplication logique ; `powersync_storage` est le rangement interne des buckets préparés pour les clients ; aucun des deux n'est exposé directement aux clients.

### Démarrage du service et du tableau de bord (§ 9.1), 2026-12-15

- `docker compose up -d powersync dashboard` exécuté depuis `~/powersync-self-hosted` : images `journeyapps/powersync-service:latest` et `powersync/powersync-dashboard:latest` téléchargées, les quatre conteneurs démarrés, les PostgreSQL toujours `healthy`.
- Premier `docker compose ps` : `powersync-service` en `Up (health: starting)` sur `192.168.1.15:8080`, `powersync-dashboard` en `Up` sur `127.0.0.1:8090`, avec au journal la ligne « dashboard: proxying to the Service at http://powersync:8080 ». Le journal du service était encore vide à cet instant très précoce.
- Sondes validées (§ 9.2) le 2026-12-15 : `powersync-service` en `healthy`, `/probes/startup` = `200`, `/probes/liveness` = `200`, tableau de bord sur `http://127.0.0.1:8090/` = `200` depuis le serveur. Le journal du service montre le slot de réplication créé, la réplication de `public.exemples`, le snapshot terminé (`snapshot_done: true`) et le flux de réplication activé à 22:20:08 UTC.
- Diagnostic validé (§ 9.3) le 2026-12-15, par requêtes filtrées avec `jq` (déjà présent en 1.7.1, aucun secret affiché) : version du service `1.31.1` (≥ 1.27.1), `active_sync_rules.errors` = `[]`, connexion de réplication avec `initial_replication_done: true`, `wal_status: reserved` (différent de `lost`), `replication_lag_bytes: 0`, et `deploying_sync_rules` = `null`.
- Restent à valider : CLI § 9.4, puis accès au tableau de bord par tunnel SSH § 9.6.

### CLI PowerSync (§ 9.4) — correction `_type` le 2026-12-15

- NodeSource a installé le paquet `nodejs 22.24.0`, mais la session affichait encore Node `v20.20.2` / npm `10.8.2` préexistants (chemin prioritaire ou cache de commandes du shell) : la CLI a été installée globalement avec ce npm, sans blocage.
- `powersync link`, `validate` et `status` ont échoué avec : « service.yaml ... is missing `_type`. Add `_type: self-hosted` for this command ». Correction appliquée le 2026-12-15 : ajout de `_type: self-hosted` en première ligne de `powersync/service.yaml` sur le serveur, et ajout de la même ligne à l'exemple du § 7 ci-dessus. Le fichier est modifié sur place (même inode) car il est monté en bind-mount dans le conteneur ; un redémarrage du service devra confirmer que le fichier ainsi modifié est toujours accepté au démarrage.
- `powersync/cli.yaml` a été créé (83 octets) et passé en permissions `600` : ne jamais en coller le contenu.
- Après ajout de `_type: self-hosted` (fichier réécrit sur place, 626 octets), `powersync link` répond « Updated powersync/cli.yaml with self-hosted link ». `powersync validate` valide la Sync Config, mais échoue sur le schéma de `service.yaml` : `PS_SOURCE_URI` et `PS_STORAGE_URI` sont indéfinies dans le shell de l'hôte, car ce sont des variables construites uniquement dans l'environnement du conteneur par Compose (§ 6), absentes de `.env`. Correctif : les exporter temporairement dans le shell à partir des mots de passe de `.env` avant `powersync validate` (noms d'hôtes Docker internes sans incidence, les tests de connexion étant non pris en charge pour l'auto-hébergé). Ne pas les écrire durablement dans `.env`.
- `powersync status` est favorable : instance joignable, connexion par défaut `connected`, slot `powersync_1_75da`, `Initial replication done: true`, table `public.exemples` utilisée pour la réplication. Le `node` du shell reste celui de nvm (`~/.nvm/versions/node/v20.20.2/bin/node`) devant le Node 22.24.0 de NodeSource ; la CLI exécutable est `/usr/bin/powersync`. Sans conséquence constatée pour les commandes (§ 9.4).
- Avec `PS_SOURCE_URI` et `PS_STORAGE_URI` exportées temporairement dans le shell, `powersync validate` répond « All validation tests passed » (schéma, connexions avec l'avertissement normal pour l'auto-hébergé, Sync Config). Le service `powersync` a ensuite été redémarré pour éprouver le `service.yaml` corrigé : au contrôle à froid, conteneur `healthy`, sondes `startup`, `liveness` et tableau de bord à `200`, et journal montrant l'arrêt propre puis le redémarrage v1.31.1 sur le fichier `/config/service.yaml` corrigé, stockage `postgresql` activé, « Service started », « Sync config unchanged », « Initial replication already done », télémétrie désactivée. Le fichier corrigé avec `_type: self-hosted` est donc accepté par le service.

### Installation validée le 2026-12-15 (§ 9.5)

Les cinq critères du § 9.5 sont remplis sur `datasas` : les quatre conteneurs sont démarrés avec les PostgreSQL `healthy` ; les sondes répondent `200` ; le diagnostic est sans erreur avec réplication initiale terminée en service v1.31.1 ; `powersync validate` et `powersync status` sont favorables ; le tableau de bord répond `200` sur le serveur et est joint depuis le poste Windows par tunnel SSH, avec son jeton propre `PS_DASHBOARD_TOKEN` distinct du jeton d'administration CLI. L'installation de l'infrastructure PowerSync auto-hébergée est donc terminée pour le périmètre de cette tranche (POC isolé en LAN, table `exemples`). Restent avant toute exposition réelle, conformément aux listes des § 11.3 et § 15 : épingler les images aujourd'hui en `latest`, passer l'authentification client en RS256/JWKS et désactiver HS256 et les jetons temporaires, HTTPS par reverse proxy si accès Internet, sauvegardes automatisées avec restauration testée, supervision du diagnostic, et les mises à jour Ubuntu restantes signalées par `apt` (107 paquets au 2026-12-15 après les installations de la journée).

### Accès permanent au tableau de bord en `localhost:8090` — besoin du 2026-12-15, mis en œuvre le 2026-12-16

- Besoin exprimé par le propriétaire : ouvrir son poste Windows puis taper directement `http://localhost:8090` dans le navigateur, sans avoir à relancer la commande `ssh -L ...` à chaque fois, le serveur `datasas` étant allumé en permanence.
- Piste recommandée : tunnel SSH automatique lancé au logon Windows (tâche planifiée, reconnexion en boucle, `-N` avec `ServerAlive*`), authentifié par une clé dédiée déposée sur un compte serveur restreint au seul transfert de ports (`restrict,port-forwarding`, pas de shell). Le tableau de bord reste lié à `127.0.0.1:8090` sur le serveur et n'est jamais exposé au LAN.
- Alternative écartée : lier le tableau de bord à l'adresse LAN du serveur pour un accès direct sans tunnel — déconseillée par le § 9.6 (aucune authentification propre, bouton *Reprocess* accessible à tout le LAN, *Sync Test* inutilisable hors `localhost`/HTTPS).
- Étape 1 réalisée le 2026-12-15 sur le poste Windows : clé Ed25519 dédiée `id_ed25519_powersync_tunnel` dans `~/.ssh`, sans phrase secrète (choix du propriétaire pour un lancement totalement automatique), empreinte publique `SHA256:Ic46C4d61/87kA/kx7WFE4aCShCjc3tt47cYjkR0S/E`. Le fichier privé ne quitte jamais le poste Windows ; seule la clé publique, préfixée des options restrictives, a été déposée sur le serveur (voir l'étape 2 ci-dessous).
- Étape 3 réalisée le 2026-12-16 sur le poste Windows : fichier `~/.ssh/config` créé (aucun fichier préexistant) avec l'hôte `datasas` — `192.168.1.15`, utilisateur `tunnelps`, clé dédiée en `IdentitiesOnly yes`, `ServerAliveInterval 30` / `ServerAliveCountMax 3`, `ExitOnForwardFailure yes`, et les deux `LocalForward` (`8090` vers la boucle locale du serveur, `8080` vers son adresse LAN).
- Étape 4 validée le 2026-12-16 : `ssh -N datasas` depuis PowerShell ne demande aucun mot de passe, ne produit aucune sortie et n'ouvre aucun shell ; pendant ce tunnel, `http://localhost:8090` charge le tableau de bord avec **Health** « All clear! No issues to address », source `Connected`, réplication `Streaming changes` (dernière réplication le 16 déc. à 08:13:52, WAL non répliqué `0 B`) et Sync Config `v2 (e458)` `Active`. `Ctrl+C` arrête proprement le tunnel et rend le prompt PowerShell. Reste l'étape 5 : tâche planifiée au logon relançant ce tunnel en boucle. Script `Scripts\powersync-tunnel.ps1` créé le 2026-12-16 sur le poste Windows : boucle `ssh -N datasas` avec journal horodaté local (rotation à 1 Mo) et nouvelle tentative toutes les 15 secondes après chaque fin de tunnel ; sa création est vérifiée par `Get-Content` et `Test-Path`. Premier essai de tâche planifiée sans effet : le module ScheduledTasks de PowerShell 5.1 n'a pas de paramètre `-Delay` sur `New-ScheduledTaskTrigger -AtLogOn`, donc aucun déclencheur n'a été créé et l'enregistrement a été refusé. Correction : déclencheur au logon sans délai fixe, la boucle du script absorbant l'attente réseau par ses nouvelles tentatives toutes les 15 secondes. Tâche « PowerSync Tunnel datasas » ensuite créée et vérifiée en état `Ready` : action PowerShell masquée (`-WindowStyle Hidden -ExecutionPolicy Bypass`) sur `Scripts\powersync-tunnel.ps1`, déclencheur logon sur l'utilisateur du poste (délai vide, compensé par la boucle), limite d'exécution réglée à 3650 jours sur l'instance pour neutraliser le plafond par défaut de 72 heures du Planificateur. Démarrage manuel de test le 2026-12-16 à 08:55 : tâche en état `Running` (`LastTaskResult` 267009 = tâche en cours d'exécution), ligne « demarrage ssh datasas » au journal local à 08:55:55 et processus `ssh` présent. Rafraîchissement du navigateur confirmé par capture le 2026-12-16 : `http://localhost:8090` recharge **Health** « All clear! No issues to address », source `Connected`, réplication `Streaming changes` (dernière réplication à 08:58:55, WAL non répliqué `0 B`), Sync Config `v2 (e458)` `Active`, le tout pendant que la tâche planifiée fait tourner le tunnel, sans aucune commande `ssh` manuelle dans la fenêtre PowerShell de test. Reste la preuve naturelle du déclencheur à la prochaine ouverture de session Windows : ouvrir le poste, attendre quelques secondes, taper directement `http://localhost:8090`.
- Personnalisation des raccourcis SSH demandée le 2026-12-16 : remplacer `ssh lawi@192.168.1.15` par `ssh datasas`. Application confirmée le 2026-12-16 : `~/.ssh/config` du poste Windows réorganisé, `Host datasas` → utilisateur `lawi` (session interactive, mot de passe encore demandé, prompt `lawi@datasas`), et le tunnel renommé `Host datasas-tunnel` → `tunnelps` avec la clé restreinte et les deux `LocalForward`, script `powersync-tunnel.ps1` normalisé en `-N datasas-tunnel` et tâche redémarrée ; contrôle du 2026-12-16 : écouteurs `127.0.0.1:8090` et `[::1]:8090` en `LISTENING` et `Test-NetConnection` à `True`. Incident transitoire observé avant cela : `http://localhost:8090` en `ERR_CONNECTION_REFUSED` alors qu'un processus `ssh` tournait encore sur l'ancien tunnel vers `lawi` (sans forwards) ; résolu par l'arrêt complet de la boucle et du processus, puis redémarrage de la tâche. Un test manuel `ssh -v -N datasas-tunnel` a confirmé entre-temps l'authentification par clé et l'établissement des forwards. Confirmation finale par capture le 2026-12-16 : `http://localhost:8090` charge **Health** (« All clear! No issues to address », source `Connected`, réplication `Streaming changes` à 12:12:10, WAL non répliqué `0 B`, Sync Config `v2 (e458)` `Active`), la tâche planifiée faisant tourner le tunnel en arrière-plan. Incident du 2026-12-16 : fermer la fenêtre PowerShell tuait le tunnel (`LastTaskResult` 3221225786 = `0xC000013A`, arrêt de console) parce que la tâche avait été démarrée depuis cette console. Correctif appliqué : lanceur `Scripts\powersync-tunnel.vbs` (WScript.Shell, sans console visible) comme action de la tâche, à la place de `powershell.exe`. Contrôle après fermeture de la fenêtre et réouverture d'une nouvelle : processus `ssh` toujours vivant (PID 44256, démarrage 18:14:02) et écouteurs `127.0.0.1:8090` / `[::1]:8090` toujours en `LISTENING`. Option non faite à ce jour : connexion sans mot de passe pour `lawi`, qui exigerait de déposer une clé personnelle sur ce compte.
- Étape 2 entamée côté serveur le 2026-12-16 (00:09, heure du serveur) : compte `tunnelps` créé (`uid=1001`, shell `nologin`, aucun groupe secondaire), répertoire `/home/tunnelps/.ssh` installé en `700` (confirmé en `sudo ls -ld`). Premier dépôt de clé sans effet : le bloc collé d'un coup dans le terminal a fermé le heredoc avant le collage manuel de la ligne de clé publique, créant un `authorized_keys` probablement vide. Méthode de reprise retenue : transférer le fichier public seul par `scp` dans `/tmp` du serveur, puis l'ajouter préfixé dans `authorized_keys` uniquement si ce fichier est vide, sans collage pendant l'exécution. Transfert `scp` de la clé publique réussi le 2026-12-16 (107 octets, 100 %). Le bloc root conditionnel collé ensuite n'a rien exécuté : les lignes en attente dans le terminal ont été purgées au prompt de mot de passe de `sudo bash`, qui ouvre ensuite un shell root vide. Reprise exécutée directement dans ce shell root déjà ouvert (plus aucun prompt `sudo`, donc plus de purge), en petits blocs espacés par leurs sorties : `authorized_keys` créé avec la ligne préfixée `restrict,port-forwarding`, en `600` chez `tunnelps`, 132 octets, fichier public temporaire supprimé. Des commandes rejouées en double après la sortie de root ont ensuite échoué en `lawi` sur les permissions, sans effet, puis une ligne `exit` a fermé la session SSH vers le prompt PowerShell local.

### Reste à faire après la génération de `.env`

- [x] § 6 : créer `docker-compose.yml` dans `~/powersync-self-hosted/` (validé le 2026-12-15).
- [ ] § 7 : créer `powersync/service.yaml` (références `!env` uniquement, aucun secret en clair) et `powersync/sync-config.yaml` (§ 8.1).
- [x] § 8 : démarrer les deux PostgreSQL, puis préparer la source (table d'exemple, rôle `powersync_role`, publication `powersync`) et le stockage (validé le 2026-12-15).
- [x] § 9 : démarrer le service et le tableau de bord, puis valider sondes, diagnostic et CLI (validé le 2026-12-15 : service v1.31.1 `healthy` après redémarrage sur le fichier corrigé, sondes `200`, diagnostic sans erreur, `powersync validate` et `status` favorables).
- [x] § 9.6 : accès au tableau de bord depuis le poste de travail par tunnel SSH (validé le 2026-12-15 depuis un terminal PowerShell du poste Windows, après un premier essai depuis le terminal du serveur lui-même soldé par `bind [127.0.0.1]:8090: Address already in use`). Ouvert en `http://localhost:8090`, instance affichée `localhost:8080` / `Self-hosted` / `Connected` : page **Health** « All clear! No issues to address », connexion source PostgreSQL `Connected` (`postgres-source:5432/powersync_source`), activité `Streaming changes`, WAL non répliqué `0 B`, Sync Config `v1 (75da)` `Active` ; page **Sync Streams** conforme au fichier déployé (édition 3, stream `exemples`) avec le bandeau « config-managed » ; pages **Read Setup** et **Write Setup** générées pour ce stream ; page **Sync Test** ouverte (aucun jeton client connecté dans cette tranche : la preuve de synchronisation de bout en bout avec un client reste l'étape applicative suivante, § 9.5) ; bouton **Reprocess** de *Settings* non actionné.
- [ ] Hors installation proprement dite : 118 mises à jour Ubuntu signalées au 2026-12-15 (dont 67 de sécurité) ; à traiter lors d'une fenêtre de maintenance, après validation de l'installation.
