# Printed PDF forms: scan, fill, sign, print

A paper type may carry its printed form as a PDF template (migration 096). The cycle,
roles and attachments are configured once on the canvas as before; this adds the paper
itself.

## How a form gets in

1. An account holding `admin.documentTypes` (the same capability that creates a type —
   Magdy, the CFO, whoever the access screen grants it to) opens the type and uploads the
   PDF under **Printed PDF form**.
2. The system scans it and reports what it found:
   - **AcroForm** — interactive widgets; names, kinds and rectangles are exact.
   - **Flat form** — printed blanks read from the page's own operators: writing lines
     (stroked, thin-filled, or typed underscores), empty boxes, near-square checkboxes.
     Each blank is named by the label printed beside it; a label asking for a signature
     (Prepared/Approved/Received by, توقيع…) becomes a signature field; date and amount
     labels become date and number fields.
   - **Scan** — no text layer. Reported as a scan with zero guessed fields; upload the
     digital original. OCR of scanned stock is not claimed.
3. The admin confirms the map: rename labels, fix kinds, remove false positives, and say
   which stage role signs under each signature line. Saving joins the non-signature
   fields to the type's form schema, so creating a paper asks for exactly those inputs
   on web and mobile.
4. The user creates the paper, fills the fields in the system, and sends it. It routes
   through the configured cycle automatically, notifying each stage's holders; no human
   carries it between stages.

## How it prints

- **Print full paper** — the template with every value on its line and each approver's
  signature image directly above the signature line mapped to their stage role, their
  name printed under it. AcroForm values are set natively and flattened.
- **Print inputs only** — blank pages of the same size carrying only the entered data
  and signatures at the same coordinates, for pre-printed stock already in the printer
  (Epson and similar). The type's **printer offsets** (X/Y, in PDF points; 72 pt = 1
  inch) shift everything until a test print lands exactly on the printed blanks. The
  calibration is saved on the type, so it is set once per printer/form pair.

Arabic values are shaped by the browser overlay renderer (standard PDF fonts have no
Arabic glyphs or shaping) and merged onto the rendered paper at the same coordinates.

## Honest limits

- Flat-form detection is geometry, not understanding: unusual layouts can miss a blank
  or invent one, which is why the map is confirmed by a person once.
- Scanned forms need the digital original; there is no OCR path yet.
- Live accuracy on the factory's real forms is proven at the final test with those
  forms, the real printer, and a calibration print.
