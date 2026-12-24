# Forma · Design rules and screen contracts

[PRD](PRD.md) · [Selected HTML reference](references/Forma-Quotation.html) · [Original desktop preview](references/Quotation-preview.png)

Retain the deep green navigation, cream canvas, white surfaces, warm architectural illustration, serif headings and quiet labels. The reference supplies style. The current PRD controls behaviour. Remove product photos, phase actions and the right-hand estimate panel.

## Screen contracts

- **Login and sign-up** share one recognisable entry design. Preserve valid input on correctable errors. Do not expose the previous account while restoring a session.
- **Dashboard** uses a bento grid with clear hierarchy. A prominent new quotation action, links to each destination and readable graphs must remain reachable as tiles stack on narrow screens. Confirm actual metrics before coding.
- **Leads and Customers** share contact inputs. Keep the primary row actions visible on phones. Distinguish converting a lead from quoting for one.
- **Quotation** keeps the client, property, version and save state visible near the working context. Group lines under editable space names. Put the add action where the next row will appear. Preserve focus after adding or renaming. No modal for component details.
- **Totals** place specifications after the final room and the breakdown after specifications. Collapse the floating amount into its matching summary when visible. Respect device safe areas, the keyboard, reduced motion and screen-reader labels.
- **Revision controls** name the target explicitly, for example “Save changes to V1” and “Save as V3”. Make a blank version and a copy for another customer distinct choices.

## Mobile decision

Use compact stacked inputs in each inline component block. Preserve desktop field order, touch targets and visible field labels. Keep the add button close to the last line. Retain the bottom summary and floating total. Studio settings opens outside primary navigation.

## Review

Check mobile, tablet and desktop with long names, active keyboard, slow requests, failed saves and recovery.
## 24 December · Controls and quotation refinement

Use the shared Dropdown for every select. Preserve native form behaviour and keyboard interaction, including an OS picker fallback where custom pickers are unavailable. Search is deferred and should be added to this shared control for all dropdowns together.

Use restrained clay brush strokes under section titles, serif room headings with an Edit action, stronger primary buttons and quieter secondary actions. Keep numerical metrics free of decoration. Lead and customer creation and editing use modal forms. Quotation entries stay inline. The final breakdown pairs a discount, tax and budget card with the itemised total and a high-contrast grand total. Stack the cards on phones.

## Navigation and feedback

The desktop header centres the primary destinations. At 900px and below a floating bottom bar uses the same four destinations and keeps settings at the top. The mobile total sticks above the room editor to avoid covering the menu. Use the version switcher to distinguish the selected draft or saved version.

Destructive changes use labelled confirmation dialogs. Focus starts on Cancel. Escape dismisses the dialog. Show validation near the affected field or identify the room and item. Keep sync failures visible until recovery. Show save confirmations after the server acknowledges changes. Missing client routes return a branded page with HTTP 404.

## Quotation navigation and comparison

Use addressable pages including /quotations/archive and /quotations/{id}/draft or /quotations/{id}/v{number}. The in-app Back control follows browser history with a parent destination on direct entry. The selected draft is a text status. Room totals align to the right. The amount preset toggles on and off.

Search choices directly below the triggering field. Only the component selector uses a centred dialog. Notifications count down for 3.4 seconds at bottom right above the mobile bar. The version comparison groups additions, removals and edits and hides unchanged lines. New revisions preserve line identifiers. Legacy rows without IDs match by room and name, preferring identical values.
