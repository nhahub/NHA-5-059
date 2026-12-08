# Development seed data

`npm run seed` creates the application's roles only:

- `OWNER`
- `ADMIN`
- `BUYER`
- `SELLER`
- `SITE_ADMIN`
- `SUPPORT_TEAM`

Roles are upserted by name, so running the seed repeatedly is safe. Existing roles are left unchanged, and the seed does not create or modify users, companies, listings, wallets, or any other records. It does not delete database data.

From `Server`, run:

```powershell
npm run seed
```

The seed connects to the database configured in `Server/.env`; review the target database before running it.

## Material categories

`npm run seed:categories` adds the default listing categories, their Metals and Plastics subcategories, and the inactive/prohibited examples. It matches existing categories by case-insensitive name and parent and leaves existing records unchanged, so it is safe to rerun.

This seed connects to the database configured in `Server/.env`; review the target database before running it.
