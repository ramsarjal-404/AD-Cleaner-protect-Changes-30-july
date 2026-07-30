# AD Cleaner in Protect

A high-fidelity, interactive **prototype** of the Lepide **Active Directory Cleaner** feature, built into the Lepide Protect UI using the **Lepidus design system** (brand navy `#1C4599`, Open Sans, pill controls).

Static HTML + vanilla JS — no build step. Serve the folder and open the pages.

## Run

```bash
python -m http.server 8321
# then open http://localhost:8321/home.html
```

## Pages

| File | What it is |
|---|---|
| `home.html` | App launcher |
| `dashboard.html` | Lepide Protect overview dashboard (charts, date-range popover, notifications) |
| `policy-management.html` | Policy Management table — row actions menu, "Create Policy" hover menu, animated progress bars |
| `create-ad-cleaner.html` | Canonical **Active Directory Cleaner policy creator** (Scope → Schedule → Notifications → Cleanup Actions → Reports → Review & Save) |
| `ad-cleaner-wizard.html` | Compatibility redirect to the canonical policy creator |
| `ad-cleaner.html` | AD Cleaner single-page overview / management view |

## Flow

`policy-management.html` → **Create Policy** → **Policy for AD Cleaner** → `create-ad-cleaner.html`.

## Notes

- This is a frontend prototype with no real Active Directory or email connection. New policies are saved inactive and activation is a separate action.
- Seed domain `LPDE4.local`; default action template `20 / 40 / 60 / 365` days; `Administrator` is a protected exclusion.

🤖 Prototype built with [Claude Code](https://claude.com/claude-code)
