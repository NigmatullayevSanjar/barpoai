-- Egasi (2026-11-29): hisobot oluvchisi. Prorab hisobotini obyekt bosh muhandisiga, bosh muhandis — mijoz adminiga
-- yuboradi; hisobotni faqat oluvchi qabul qiladi yoki qaytaradi. Eski hisobotlarda oluvchi yo'q (NULL): ularni
-- avvalgidek `reports.review` huquqi borlar tekshiradi.
ALTER TABLE reports ADD COLUMN recipient_id uuid;
ALTER TABLE reports ADD CONSTRAINT reports_recipient_fk FOREIGN KEY(tenant_id,recipient_id) REFERENCES users(tenant_id,id);
