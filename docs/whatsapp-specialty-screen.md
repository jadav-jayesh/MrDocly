# WhatsApp Flow — the specialty screen

The Data Endpoint side of this is done and deployed with the app. The screen
itself is **not in this repo**: the Flow JSON lives in Meta's Flow Builder, and
the endpoint only feeds it data. Until the screen below is published, the
endpoint's `SPECIALTY_SELECT_*` response has nowhere to land and the flow will
error at that step.

## What changed in the flow

```
before   LANGUAGE → CITY → DOCTOR → (main menu) → DATE → SLOT → CONFIRM
after    LANGUAGE → CITY → SPECIALTY → DOCTOR → (main menu) → DATE → SLOT → CONFIRM
```

The specialty step is skipped automatically — the endpoint returns
`DOCTOR_SELECT_*` directly — when the chosen city has one bookable specialty or
none, so nobody pays a tap for a list of one.

## Screen to add

Add three copies, one per language: `SPECIALTY_SELECT_EN`,
`SPECIALTY_SELECT_HI`, `SPECIALTY_SELECT_GU`. Only `title`, `label` and the
`__example__` values differ between them; every `name` must stay exactly as
written, because the endpoint reads `specialty_choice` and `city` by those
names.

```json
{
  "id": "SPECIALTY_SELECT_EN",
  "title": "Choose a specialty",
  "data": {
    "language": { "type": "string", "__example__": "English" },
    "city": { "type": "string", "__example__": "Ahmedabad" },
    "specialty_select_note": {
      "type": "string",
      "__example__": "What kind of doctor do you need in Ahmedabad?"
    },
    "specialties": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "title": { "type": "string" },
          "description": { "type": "string" }
        }
      },
      "__example__": [
        { "id": "ANY", "title": "Any / Not sure", "description": "Show me every available doctor" },
        { "id": "Dentist", "title": "Dentist", "description": "2 doctors available" }
      ]
    }
  },
  "layout": {
    "type": "SingleColumnLayout",
    "children": [
      { "type": "TextBody", "text": "${data.specialty_select_note}" },
      {
        "type": "Form",
        "name": "specialty_form",
        "children": [
          {
            "type": "RadioButtonsGroup",
            "name": "specialty_choice",
            "label": "Specialty",
            "required": true,
            "data-source": "${data.specialties}"
          },
          {
            "type": "Footer",
            "label": "Continue",
            "on-click-action": {
              "name": "data_exchange",
              "payload": {
                "language": "${data.language}",
                "city": "${data.city}",
                "specialty_choice": "${form.specialty_choice}"
              }
            }
          }
        ]
      }
    ]
  }
}
```

`city` is carried on the payload rather than re-derived. The endpoint needs it
to scope the doctor list, and a Flow only forwards fields a screen declares —
drop it from the payload and the specialty filter silently widens to every
city.

## Routing model

Two edges per language:

```json
"CITY_SELECT_EN": ["SPECIALTY_SELECT_EN", "DOCTOR_SELECT_EN"],
"SPECIALTY_SELECT_EN": ["DOCTOR_SELECT_EN"]
```

`CITY_SELECT_*` keeps its existing edge straight to `DOCTOR_SELECT_*` — that's
the skip-the-formality path above, and removing it breaks single-specialty
cities.

## Checking it works

The endpoint decides the next screen, so a `data_exchange` on `CITY_SELECT_EN`
returns either shape depending on the city's data. Both are worth trying in the
Flow Builder preview:

- a city with several specialties → `SPECIALTY_SELECT_EN`, "Any / Not sure"
  first, each specialty carrying a live count
- a city with one → straight to `DOCTOR_SELECT_EN`

Picking a specialty whose last slot was taken between the list being built and
the tap falls back to the whole city with the "no doctors in that specialty"
note, rather than an empty screen.
