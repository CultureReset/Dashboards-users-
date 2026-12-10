#!/usr/bin/env node
/**
 * Create a dashboard account for every business in the database.
 *
 * For each active entity this:
 *   1. creates a Supabase Auth user (login name is the business slug)
 *   2. links that user to the business in entity_owners  ← real ownership
 *   3. writes the credentials to a CSV you can hand out
 *
 * Ownership recorded here is server-side and cannot be changed from a browser,
 * which is what makes editing safe to switch on.
 *
 * Usage:
 *   SUPABASE_SERVICE_KEY=<service_role key> node scripts/provision-accounts.mjs --dry-run
 *   SUPABASE_SERVICE_KEY=<service_role key> node scripts/provision-accounts.mjs
 *
 * Flags:
 *   --dry-run          show what would happen, create nothing
 *   --limit=N          only process the first N businesses (test with --limit=5)
 *   --domain=example   login address domain (default: biz.gulfcoastradar.com)
 *   --slug=example     restrict provisioning to one exact business slug
 *   --include-inactive allow that one business to remain hidden from the directory
 *
 * Safe to re-run: businesses that already have an account are skipped.
 */

import { createClient } from '@supabase/supabase-js'
import { randomBytes } from 'node:crypto'
import { chmodSync, writeFileSync, appendFileSync, existsSync } from 'node:fs'

const SUPABASE_URL = process.env.SUPABASE_URL || 'https://mkepugvdlktfsossumox.supabase.co'
const SERVICE_KEY = process.env.SUPABASE_SERVICE_KEY

if (!SERVICE_KEY) {
  console.error('Set SUPABASE_SERVICE_KEY (service_role key, from Supabase → Settings → API).')
  process.exit(1)
}

const args = process.argv.slice(2)
const flag = (name) => args.some((a) => a === `--${name}`)
const value = (name, fallback) => {
  const hit = args.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.split('=')[1] : fallback
}

const DRY_RUN = flag('dry-run')
const LIMIT = parseInt(value('limit', '0'), 10)
const DOMAIN = value('domain', 'biz.gulfcoastradar.com')
const SLUG = value('slug', '')
const INCLUDE_INACTIVE = flag('include-inactive')
if (flag('shared-password') || (INCLUDE_INACTIVE && !SLUG)) {
  console.error('Use unique passwords. --include-inactive requires an exact --slug.')
  process.exit(1)
}
const OUT = 'business-credentials.csv'
const CONCURRENCY = 5

const db = createClient(SUPABASE_URL, SERVICE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
})

/** Login address for a business. The slug is what they actually type. */
const loginEmail = (slug) => `${slug}@${DOMAIN}`

/** One random password per account. */
function makePassword() {
  return randomBytes(24).toString('base64url')
}

async function mapLimit(items, limit, worker) {
  let i = 0
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) await worker(items[i++])
    })
  )
}

async function main() {
  console.log(`\n${DRY_RUN ? 'DRY RUN — nothing will be created' : 'Provisioning accounts'}`)
  console.log(`Login domain: @${DOMAIN}`)
  console.log('Passwords: unique per business\n')

  // Default to active businesses. A hidden pilot is selected only by exact slug.
  const businesses = []
  const PAGE = 1000
  for (let from = 0; ; from += PAGE) {
    let query = db.from('entity').select('id, slug, name, email')
    if (!INCLUDE_INACTIVE) query = query.eq('is_active', true)
    if (SLUG) query = query.eq('slug', SLUG)
    const { data, error } = await query.order('slug').range(from, from + PAGE - 1)
    if (error) throw error
    businesses.push(...data)
    if (data.length < PAGE) break
  }

  if (SLUG && businesses.length !== 1) throw new Error('The selected business slug did not match exactly one record.')

  const targets = LIMIT ? businesses.slice(0, LIMIT) : businesses
  console.log(`${businesses.length} active businesses found; processing ${targets.length}.\n`)

  // Skip anything already linked.
  const { data: existing } = await db.from('entity_owners').select('entity_slug')
  const alreadyOwned = new Set((existing || []).map((r) => r.entity_slug))

  if (!DRY_RUN) {
    if (!existsSync(OUT)) writeFileSync(OUT, 'business_name,slug,login,password\n', { mode: 0o600, flag: 'wx' })
    chmodSync(OUT, 0o600)
  }

  let created = 0
  let skipped = 0
  let failed = 0

  await mapLimit(targets, CONCURRENCY, async (biz) => {
    if (alreadyOwned.has(biz.slug)) {
      skipped++
      return
    }

    const email = loginEmail(biz.slug)
    const password = makePassword()

    if (DRY_RUN) {
      console.log(`  would create  ${biz.slug.padEnd(42)} ${email}`)
      created++
      return
    }

    try {
      // 1. the account
      const { data: userRes, error: userErr } = await db.auth.admin.createUser({
        email,
        password,
        email_confirm: true, // no inbox exists for derived addresses
        user_metadata: {
          business_name: biz.name,
          gcr_slug: biz.slug, // convenience only — never trusted for access
          contact_email: biz.email || null,
        },
      })

      if (userErr) {
        // Already registered from a previous partial run — link it instead.
        if (/already/i.test(userErr.message)) {
          const { data: list } = await db.auth.admin.listUsers({ page: 1, perPage: 1000 })
          const found = list?.users?.find((u) => u.email === email)
          if (found) {
            await db.from('entity_owners').upsert(
              { user_id: found.id, entity_id: biz.id, entity_slug: biz.slug, role: 'owner' },
              { onConflict: 'user_id,entity_id' }
            )
            skipped++
            return
          }
        }
        throw userErr
      }

      // 2. ownership — the part that makes editing safe.
      //
      // onConflict must name a real unique constraint. entity_owners has
      // exactly one: UNIQUE (user_id, entity_id). Naming any other pair makes
      // Postgres reject the statement outright ("no unique or exclusion
      // constraint matching the ON CONFLICT specification"), which would fail
      // every business rather than skipping the ones already linked.
      const { error: ownErr } = await db.from('entity_owners').upsert(
        { user_id: userRes.user.id, entity_id: biz.id, entity_slug: biz.slug, role: 'owner' },
        { onConflict: 'user_id,entity_id' }
      )
      if (ownErr) throw ownErr

      // 3. credentials to hand out
      const csv = [biz.name, biz.slug, email, password]
        .map((f) => `"${String(f ?? '').replace(/"/g, '""')}"`)
        .join(',')
      appendFileSync(OUT, csv + '\n')

      created++
      if (created % 100 === 0) console.log(`  …${created} created`)
    } catch (err) {
      failed++
      console.error(`  FAILED  ${biz.slug}: ${err.message}`)
    }
  })

  console.log(`\nDone. created ${created}, already had accounts ${skipped}, failed ${failed}`)
  if (!DRY_RUN && created) {
    console.log(`Credentials written to ${OUT} — treat this file as secret.`)
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})