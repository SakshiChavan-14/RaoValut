# Rao Valut source taxonomy verification review

## Decision

**MATCH NOT CONFIRMED.** The original 17-page scan is present and was visually inspected page by page. It supports numerous corrections and confirms the reported duplicate pages, but the manifest remains a partial extraction: it still contains abbreviated ranges, the original page 14 is unreadable, and items 20.–26. on original page 7 have no visible parent heading. These are material gaps, not grounds to claim a complete match.

## Files checked

All four requested files exist, with the original located under `Refrences/` rather than the workspace root:

- Original: `Refrences/Rao Valut.pdf` — 17 image-only scanned pages; SHA-256 `4d26344e909ed383654995fd54fbab062d4a019cfa7b513730e28bd9d57c78d2`.
- Extraction specification: `Refrences/Rao Valut Folder.pdf` — 9 viewer pages; SHA-256 `174add4cd18b69d842180070c1a487f0c49a86941bcf373a8b9f6d304ef3ee8f`.
- Manifest: `Refrences/rao_valut_taxonomy_manifest.json`.
- Prior review: `Refrences/rao_valut_taxonomy_review.md`.

All original pages 1–17 were rendered and visually inspected. The scan has no selectable text; visual comparison, not text extraction alone, was used. No database or application import was performed.

## Entry counts

The manifest has **130 entries** after adding the separately represented proforma labels. Primary dispositions are mutually exclusive:

| Disposition | Count |
|---|---:|
| Verified as represented, no name/parent correction | 92 |
| Corrected from the original scan | 23 |
| Confirmed duplicate-page observation | 3 |
| Incomplete summary/range; needs fuller transcription to complete | 9 |
| Unresolved in the original scan | 3 |
| **Total** | **130** |

**Unresolved/manual-verification flags remaining: 3** (`section-b-034, section-b-035, section-b-065`). All original pages were inspected; these flags indicate unresolved source content or parentage, not pages that were skipped. Corrections and confirmed duplicates have been removed from the former 32-flag set. **Entries with incomplete content coverage: 21** (non-exclusive; includes corrected summaries). Corrected entries can still carry `entry_completeness: summary_incomplete`; disposition and content completeness are tracked separately.

Entry types:

| Entry type | Count |
|---|---:|
| `ambiguous_or_duplicate_entry` | 1 |
| `catch_all_entry` | 11 |
| `document_type` | 6 |
| `duplicate_page_notice` | 3 |
| `individual_list_item` | 56 |
| `individual_list_range` | 12 |
| `procedural_instruction` | 2 |
| `reference_entry` | 3 |
| `structural_heading` | 36 |

## Corrections confirmed from the scan

- `hierarchy-001` — `STANDING ORDER 11 (No: SBA/EST-1/38/2022)` → `STANDING ORDER 11` (original page(s) 1).
- `hierarchy-003` — `) SOCIAL AFFAIRS` → `I) SOCIAL AFFAIRS` (original page(s) 1).
- `section-b-010` — `C. CHRISTIAN ORGANISATIONS:` → `C. CHRISTIAN ORGANISATIONS :` (original page(s) 3).
- `section-b-013` — `D. DALIT ORGANISATIONS:` → `D. DALIT ORGANISATIONS :` (original page(s) 3).
- `section-b-016` — `E.LINGUISTIC ORGANISATIONS:` → `E.LINGUISTIC ORGANISATIONS :` (original page(s) 4).
- `section-b-019` — `F. FARMERS ORGANISATIONS:` → `F. FARMERS ORGANISATIONS :` (original page(s) 4).
- `section-b-028` — `1. STUDENT ORGANISATIONS:` → `I. STUDENT ORGANISATIONS :` (original page(s) 6).
- `section-b-029` — `1. Akila Bharatha Vidyarthi Parishath (ABVP) ... 11.South Kerala Sunni Student Fedaration (SKSSF)` → `1. Akila Bharatha Vidyarthi Parishath (ABVP) ... 11.South Kerala Sunni Student Federation (SKSSF)` (original page(s) 6).
- `section-b-037` — `11. CURRENT AFFAIRS` → `II. CURRENT AFFAIRS` (original page(s) 7).
- `section-b-039` — `1. Bharatiya Janata Party (BJP) ... 26. All India Raitha Party` → `1. BharatiyaJanata Party (BJP) ... 26. All India Raitha Party` (original page(s) 7).
- `section-b-046` — `1. HOME GROWN TERROR ORGANISATION (items a–g)` → `1. HOME GROWN TERROR ORGANISATION` (original page(s) 9).
- `section-b-047` — `2. PAKISTAN SPONSERED TERROR ORGANISATION (items a–1)` → `2. PAKISTAN SPONSERED TERROR ORGANISATION` (original page(s) 9).
- `section-b-048` — `3. PRO KHALISTAN TERROR ORGANISATION (items a–d)` → `3. PRO KHALISTAN TERROR ORGANISATION` (original page(s) 11).
- `section-b-049` — `4. PRO LTTE TERROR ORGANISATION (items a–c)` → `4. PRO LTTE TERROR ORGANISATION` (original page(s) 11).
- `section-b-050` — `5. JIHADI TERROR ORGANISATION (items a–b)` → `5. JIHADI TERROR ORGANISATION` (original page(s) 11).
- `section-b-051` — `6. NORTH-EASTERN INSURGENCY (items a–n)` → `6. NORTH-EASTERN INSURGENCY` (original page(s) 11).
- `section-b-053` — `a) Organisations listed in the Schedule to the U.N. Prevention and Suppression of Terrorism... Order, 2007` → `a) Organisations listed in the Schedule to the U.N. Prevention and Suppression of Terrorism (Implementation of Security Council Resolutions) Order, 2007 made under section 2 of the United Nations (Security Council) Act, 1947 and amended from time to time.` (original page(s) 11, 12).
- `section-b-057` — `Part-1, Part-2, ✓ Part-3, Part-4 (Proforma structure)` → `Part-1` (original page(s) 12, 13).
- `section-b-058` — `NOTE: THE LIST ON COMMUNAL ORGANISATION IS NOT EXHAUSTIVE BUT INDICATIVE...` → `NOTE: THE LIST ON COMMUNAL ORGANISATION IS NOT EXHAUSTIVE BUT INDICATIVE. SOME EXISTING ORGANISATIONS MAY BECOME INACTIVE OR SOME NEW ORGANISATION MAY GET REGISTERED AND BECOME ACTIVE. FIELD UNIT OFFICERS SHALL UPDATE THIS INFORMATION REGULARLY.` (original page(s) 13).
- `section-b-061` — `a) Communal elements` → `a) Political activists` (original page(s) 13).
- `section-b-062` — `b) Political activists` → `b) Communal elements` (original page(s) 13).
- `section-b-063` — `c) Naxalites and their sympathizers (sub-items 1–6)` → `c) Naxalites and their sympathizers` (original page(s) 13).
- `section-b-064` — `d) Terrorist and fundamentalists (sub-items 1–7)` → `d) Terrorist and fundamentalists` (original page(s) 13).

Additional source checks:

- Original PDF page 1 visibly prints page number `1`; the manifest's top-level printed-page references for its four structural entries were corrected from “unnumbered.” The extraction specification's own conflicting page-reference claims remain preserved in `source_occurrences`.
- `hierarchy-002` remains a child of `hierarchy-001`; its `parent_label_as_printed` was corrected to `STANDING ORDER 11` rather than the separate document-number header.
- The original prints `I) SOCIAL AFFAIRS`; the extraction specification dropped `I`.
- It prints `I. STUDENT ORGANISATIONS :` and `II. CURRENT AFFAIRS`; the specification rendered these as `1.` and `11.` respectively.
- The original spells `Student Federation` (not the specification's `Fedaration`); original page 12 reads `Nagarj Jambagi gang.`, matching the specification. A previous `Nagaraj` correction was withdrawn as unsupported.
- Dossier order is `a) Political activists`, then `b) Communal elements`; the extraction table had these reversed.
- Original page 10 confirms the retained spelling `SPONSERED` in the heading. It is not silently corrected to “Sponsored.”
- Checkmarks beside Part-1 through Part-4 are handwritten marks, recorded as scan annotations rather than printed text.

## Structural headings verified

All 36 entries classified as `structural_heading` were checked against their cited original scan pages. Their exact wording and recorded parent relationships are:

- `STANDING ORDER 11` → `ORGANISATIONS` → `I) SOCIAL AFFAIRS` → `1. COMMUNAL ORGANISATIONS:` → `A.HINDU ORGANISATIONS`, `B. MUSLIM ORGANISATIONS`, `C. CHRISTIAN ORGANISATIONS :`, `D. DALIT ORGANISATIONS :`, `E.LINGUISTIC ORGANISATIONS :`, `F. FARMERS ORGANISATIONS :`, `G. LABOUR ORGANISATIONS`, `H. SERVICE ORGANISATIONS:`, `I. STUDENT ORGANISATIONS :`, `J. TEACHERS ORGANISATIONS`.
- Under `ORGANISATIONS`: `II. CURRENT AFFAIRS` → `POLITICAL PARTIES`; `1. LEFT WING ORGANISATION:`; and `TERROR ORGANISATIONS` → `1. HOME GROWN TERROR ORGANISATION`, `2. PAKISTAN SPONSERED TERROR ORGANISATION`, `3. PRO KHALISTAN TERROR ORGANISATION`, `4. PRO LTTE TERROR ORGANISATION`, `5. JIHADI TERROR ORGANISATION`, `6. NORTH-EASTERN INSURGENCY`, `7. OTHER TERROR ORGANISATION`.
- As other headings under `STANDING ORDER 11`: `DIRECTIVES`, `III) OTHER IMPORTANT ASPECTS` (with the verified dossier labels `a) Political activists`, `b) Communal elements`, `c) Naxalites and their sympathizers`, `d) Terrorist and fundamentalists`, `e) Farmer Leaders`, `f) Labour Leaders`, `g) Linguistic Protagonists`, `h) Ananda Margis`), and `IV) OTHER IMPORTANT RECORDS`.

These source classifications remain historical metadata and must not be used to profile or classify people or groups. Separately, Rao Valut has an approved built-in folder catalogue containing only 22 explicitly selected, verified structural headings. The application checks verification status, completeness, ambiguity, confirmed parent relationships, exact names, and a fixed source order before installation; it does not import the full manifest or its non-folder entries. The catch-all `i) Any other important persons.` remains a reference entry, not a folder, and is not installed.

## Duplicate pages and repeated lists

The original scan visually confirms the three reported repetitions. Notices are retained as source observations, not duplicated taxonomy content:

- Original source PDF page 8 repeats the unheaded items 20.–26. on page 7 (printed page 8): `section-b-036`.
- Original source PDF page 10 repeats the page 9 `1. LEFT WING ORGANISATION:` and `TERROR ORGANISATIONS` material (printed page 9): `section-b-044`.
- Original source PDF page 17 repeats items 18.–29. and signature/addressee material from page 16; page 17 has no printed page number: `section-b-074`.

## Incomplete and unresolved entries

The following entries remain incomplete summaries rather than full transcription of the visible source items:

- `section-b-011` — `1. Karnataka Catholic Christian Kannada Sangha ... 3. Karnataka Tamil Christian Sangha`; original page(s) 3.
- `section-b-014` — `1. Karnataka Dalitha Sangharsha Samiti (Pro.Krishnappa Bana) ... 18. Dalith Panthers Of India`; original page(s) 3.
- `section-b-017` — `1. Karnataka Rakshana Vedike (Narayanagowda Bana) ... 18. Sarva Sanghatanegala Okkuta.`; original page(s) 4.
- `section-b-020` — `1. Karnataka Rajya Raitha Sangha (K.S.Puttannaiah Bana) ... 27.Karnataka Rajya Tambaku Belegarara Sangha`; original page(s) 4, 5.
- `section-b-023` — `1. Centre of Indian Trade Union (CITU) ... 20.Karnataka Rajya Raitha Anuvugarara Sanga (R), Bangalore.`; original page(s) 5.
- `section-b-026` — `1. Karnataka State Government Employees Association. ... 22.Life Insurance Corporation (LIC) Officers and Employees Association`; original page(s) 5, 6.
- `section-b-029` — `1. Akila Bharatha Vidyarthi Parishath (ABVP) ... 11.South Kerala Sunni Student Federation (SKSSF)`; original page(s) 6.
- `section-b-034` — `20. ChikkodiJilla Horatasamithi (Kurune Bana) ... 25. Aranya Bhumi & Vasathi Hakku Horata Samithi`; original page(s) 7.
- `section-b-035` — `26. Others`; original page(s) 7.
- `section-b-039` — `1. BharatiyaJanata Party (BJP) ... 26. All India Raitha Party`; original page(s) 7.
- `section-b-042` — `1. Pragthipara Vidyarthi Kendra ... 10.People's Union for Civil Liberties (PUCL)`; original page(s) 9.
- `section-b-046` — `1. HOME GROWN TERROR ORGANISATION`; original page(s) 9.
- `section-b-047` — `2. PAKISTAN SPONSERED TERROR ORGANISATION`; original page(s) 9.
- `section-b-048` — `3. PRO KHALISTAN TERROR ORGANISATION`; original page(s) 11.
- `section-b-049` — `4. PRO LTTE TERROR ORGANISATION`; original page(s) 11.
- `section-b-050` — `5. JIHADI TERROR ORGANISATION`; original page(s) 11.
- `section-b-051` — `6. NORTH-EASTERN INSURGENCY`; original page(s) 11.
- `section-b-056` — `1. The files should be maintained unit-wise in SIIMS Software. ... 9. The information of the above- mentioned organisations shall be maintained in the following proforma.`; original page(s) 12.
- `section-b-063` — `c) Naxalites and their sympathizers`; original page(s) 13.
- `section-b-064` — `d) Terrorist and fundamentalists`; original page(s) 13.
- `section-b-072` — `1. List of vital Installations ... 28.Assaults/murders in the state having political connections and their ramifications.`; original page(s) 15, 16.


The three unresolved entries are:

- `section-b-034` and `section-b-035`: items 20.–26. begin at the top of original page 7 (printed page 8) without a visible heading. The extraction specification suggests `1. COMMUNAL ORGANISATIONS:` as a candidate parent, but the scan does not confirm it; the manifest leaves `parent_id` unset and records the candidate separately. The duplicate notice for page 8 retains that same uncertainty without claiming a parent.
- `section-b-065`: original page 14 is a blurred photograph. Its contents cannot be transcribed reliably; retain the placeholder and require a clearer source.

## Section E discrepancy

Sections A–D and E of the specification were compared against the original scan, while preserving the specification's wording as source metadata. Section C's node summary uses `() SOCIAL AFFAIRS` and `11. CURRENT AFFAIRS`; the scan reads `I) SOCIAL AFFAIRS` and `II. CURRENT AFFAIRS`. Section D incorrectly characterizes the first as missing an opening parenthesis and says the student heading is digit `1`; the scan reads `I. STUDENT ORGANISATIONS :` with Roman I. These source-specification claims are retained verbatim in metadata with corrected scan readings alongside them.

Section E's visible JSON fragment ends at `category_003`, `1. LEFT WING ORGANISATION:`, before JSON closure or further entries; its outline is incomplete and cannot be compared one-to-one with the A–D material. The fragment also renders the current-affairs heading as `11. CURRENT AFFAIRS`, unlike the scan's `II. CURRENT AFFAIRS`. The manifest does not infer missing entries from Section E.

Section D also identifies nonconsecutive lettering in the exchange-of-fire sub-items and says item 10 of the original-record list ends mid-sentence. Both observations are preserved; the relevant list is still an abbreviated range (`section-b-072`), so those subitems and the continuation have not been independently transcribed into manifest entries.

## Historical-reference boundary

The manifest remains a historical source-reference document, not a complete operational taxonomy. No operational profiling, tracking, scoring, watchlists, or automated inference based on identity or association was created. The application does not seed/import the manifest wholesale: its separately approved built-in folder catalogue installs only the 22 verified structural headings selected and guarded by `BuiltInFolderCatalogue`. Incomplete or ambiguous entries, all non-folder entries, and all other unselected manifest content remain archival only. The catalogue installer preserves existing user folders, records, and assignments.
