# Main flow walkthrough (PRD section 8)

Run on 2026-12-24 against a local Supabase with a production build (`next start`), in
Orca's built-in browser. Phone shots use a 390 px wide emulated viewport, not a real
phone. The product and images are made up.

1. Admin creates a product with images and questions, then opens the survey.
   ![Product editor](01-admin-product-editor.png)
2. A respondent opens the link on a phone and sends answers.
   ![Respondent page](02-respondent-mobile.png)
   ![Thank you](03-respondent-thanks.png)
3. The admin sees respondents, then reviews results and chooses Go.
   ![Product list](04-admin-product-list.png)
   ![Results](05-admin-results.png)
4. Questions are locked once answers exist.
   ![Locked questions](06-questions-locked.png)
5. After closing, the link says so. The collage shows no results.
   ![Closed](07-respondent-closed.png)
   ![Collage](08-collage-mobile.png)
