export const EXAMPLES = [
  { name: 'Dates', re: '(\\d{4})-(\\d{2})-(\\d{2})', text: 'Invoices issued 2026-03-14 and 2026-11-02.\nPayment due by 2026-12-01, reminder sent 2026-11-27.\nNot a date: 20261-3-4' },
  { name: 'Emails', re: '\\w+(?:\\.\\w+)*@\\w+(?:\\.\\w+)+', text: 'Contact sales@northwind.test or first.last@mail.papyrus.test.\nBroken: @nope.test and user@.test' },
  { name: 'Hex colours', re: '#[0-9a-fA-F]{6}\\b|#[0-9a-fA-F]{3}\\b', text: 'primary #e8590c, accent #2f9e44, muted #888, bad #12345g' },
  { name: 'Worst case', re: '^(a+)+$', text: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaab' },
];
