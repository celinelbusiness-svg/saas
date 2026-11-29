# SimulAdapt

Logiciel en ligne pour artisans spécialisés en salle de bain seniors / PMR :
simulateur MaPrimeAdapt', devis et factures, relances automatiques des clients et de l'AMO.

## Ce que fait l'application

| Qui | Ce qu'il fait | Ce qui est automatique |
|---|---|---|
| **Particulier** | Remplit le simulateur sur la page de l'artisan (`/a/nom-de-l-artisan`), accepte le devis en ligne | Reçoit son résultat, son devis, sa facture et les rappels par e-mail |
| **Artisan** | Crée le devis en touchant ses prestations, clique « Envoyer », puis « Créer la facture », puis « J'ai été payé » | Relances devis (J+3, J+7, J+14), relances factures (1, 8, 15 jours après l'échéance), copie des pièces à l'AMO, récapitulatif du lundi |
| **AMO** | Rien à saisir, aucun compte : il clique sur un bouton dans l'e-mail (« dossier déposé », « accord de l'Anah ») | Reçoit devis et facture, est relancé chaque semaine jusqu'au dépôt puis toutes les 3 semaines jusqu'à l'accord |

## Version 2

- **Site vitrine référencé par artisan** : accueil, travaux, aides + simulateur, contact, et une page par zone desservie (`/salle-de-bain-senior/paris-17`…), avec titres et descriptions propres, adresse canonique, données structurées (entreprise locale, FAQ, fil d'Ariane), `sitemap.xml` et `robots.txt`. Fonctionne sous `/a/<artisan>` ou sur le nom de domaine propre de l'artisan (`proxy.ts`).
- **Mon site** (espace artisan) : zones cochées, présentation, labels, photos de réalisations.
- **Pilotage** (`/admin`, réservé à `ADMIN_EMAILS`) : chiffres, anomalies, classement Google par mot-clé avec alerte e-mail si pas n° 1, noms de domaine, suspension d'un compte.
- **Abonnement Stripe** : paiement hébergé par Stripe, notifications signées, essai de 14 jours.
- **Règle acompte** : pas d'acompte sur un dossier MaPrimeAdapt' avant l'accord de l'Anah.
- **Réponses de l'AMO par e-mail** rangées dans le dossier (`/api/inbound/…`).

Non testé en conditions réelles faute de clés : envoi Brevo/Resend, paiement Stripe de bout en bout, relevé SerpApi, réception Brevo.

## Mise en ligne (Vercel + Supabase + Brevo)

1. **Base de données** : créer un projet Supabase, copier la chaîne de connexion « Transaction pooler » dans `DATABASE_URL`, puis `npm run db:migrate`.
2. **E-mails** : créer un compte Resend, vérifier votre nom de domaine, renseigner `RESEND_API_KEY` et `MAIL_FROM`. Sans clé, les e-mails sont seulement enregistrés dans la table `emails` (mode test).
3. **Hébergement** : importer ce dossier (`simuladapt/`) dans Vercel, renseigner les variables de `.env.example`. Le fichier `vercel.json` déclenche le robot de relances chaque matin (`/api/cron`, protégé par `CRON_SECRET`).
4. Compléter les pages `mentions-legales` et `confidentialite` (modèles à trous).

## En local

```bash
cp .env.example .env.local   # puis renseigner DATABASE_URL
npm install && npm run db:migrate && npm run dev
npm test                     # calculs (TVA, acompte/solde, barèmes)
node tests/e2e.mjs           # parcours complet dans un navigateur (serveur démarré)
```

## À mettre à jour chaque 1er janvier

`lib/baremes.ts` : plafonds de ressources Anah, taux et plafond de travaux de MaPrimeAdapt'.

## Sécurité

- Mots de passe hachés (scrypt), sessions en cookie `HttpOnly` / `Secure` / `SameSite`, jetons stockés hachés.
- Chaque requête est filtrée par artisan : un compte ne peut ni lire ni modifier les données d'un autre (vérifié par le test e2e).
- Requêtes SQL paramétrées, entrées validées côté serveur, e-mails échappés, en-têtes de sécurité (CSP, anti-clickjacking, HSTS).
- Limitation du nombre d'essais (connexion, inscription, simulateur, liens publics), champ piège anti-robots.
- Liens clients et AMO : jetons aléatoires de 256 bits, non indexés ; l'action de l'AMO demande un clic de confirmation (les antivirus qui pré-ouvrent les liens ne déclenchent rien).
- RLS activé sur toutes les tables : l'API publique de Supabase ne donne accès à rien.
- Données minimisées : le revenu exact et le détail de la situation de santé ne sont jamais enregistrés.
- Factures : numérotation continue attribuée à l'émission, non modifiables ensuite (annulation par avoir), coordonnées figées.

Limites connues : la limitation par adresse IP suppose un hébergeur qui renseigne `x-forwarded-for` de façon fiable (cas de Vercel) ;
l'e-mail d'inscription n'est pas vérifié ; pas encore de format Factur-X (facturation électronique obligatoire à l'émission pour les TPE en 2027).
