# Clinic FAQ Assistant

A WordPress plugin that answers patient questions using only the answers a clinic has approved. When there isn't an approved answer, it says so and points to the front desk.

![Clinic FAQ Assistant saying it has no approved answer about dry needling](https://brettwarnebold.com/wp-content/uploads/2026/12/Clinic-FAQ-Assistant-Lab-Project-By-Brett-Warnebold.webp)

- [View the demo](https://art3miscoding.github.io/daily-builds/clinic-faq-assistant/demo/) (demo mode: a made-up clinic and no AI model)
- Built with PHP, JavaScript and CSS, with no build step
- Needs WordPress 6.4 and PHP 8.1

## How It Works

1. **Staff write and approve the answers.** Each one has the question, other ways to ask it, the answer and a review date. An answer without a review in the past year is held back until someone checks it.
2. **Some questions stop first.** `rules.json` looks for a crisis, emergency symptoms, patient details and requests for medical advice. Those get a fixed message and never reach the matcher or an AI model.
3. **The rest are matched to an approved answer.** `Clinic_FAQ_Engine` compares the words, allows for synonyms and counts rare words for more. Below a 55% match, the assistant says it doesn't have an answer and offers the closest questions.
4. **An AI model can do the matching instead.** It handles wording the matcher misses, but it can only reply with the ID of an approved answer. Patients always see the clinic's text word for word. If the model fails, word matching takes over.
5. **Questions aren't stored.** The plugin doesn't save or log them. Without JavaScript, visitors still get the full list of answers.

## Use It

1. Copy the `clinic-faq-assistant` folder into `wp-content/plugins` and activate it.
2. Add answers under **Approved Answers** and set the date each one was reviewed.
3. Put the shortcode on a page. It also works in Elementor's Shortcode widget.

```
[clinic_faq_assistant title="Ask the clinic" contact_url="/contact/"]
```

### Turn On An AI Model

Nothing is sent to an outside service unless all three constants are in `wp-config.php`. The key stays on the server. Any service that accepts the OpenAI chat completions format will work.

```php
define( 'CLINIC_FAQ_API_URL', 'https://your-provider.example/v1/chat/completions' );
define( 'CLINIC_FAQ_API_KEY', getenv( 'CLINIC_FAQ_API_KEY' ) );
define( 'CLINIC_FAQ_MODEL', 'your-model-name' );
```

Requests are capped at 10 a minute for each visitor and 200 an hour for the site. Change that with the `clinic_faq_model_limits` filter.

**Before using a model on a healthcare site:** the patient details check works on patterns, so it can miss things, such as a name on its own. Have the clinic's compliance lead approve the setup, including a business associate agreement with the provider.

## Tests

```
php tests/run.php
node --test tests/run.mjs
```

The demo has its own JavaScript copy of the matcher. Both versions run the same questions in `tests/cases.json`, so they can't drift apart unnoticed. The PHP tests also cover review dates, model replies that aren't an approved ID, and the fallback when a model fails. The model tests use canned replies, not a live service.

## Credits

The starting idea was freeCodeCamp's [Build a JavaScript Trivia Bot](https://www.freecodecamp.org/learn) lab. This version adds approved answers, matching, safety checks, review dates and a WordPress editor.

Licensed under GPL-2.0-or-later.
