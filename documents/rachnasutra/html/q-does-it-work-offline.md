# Does it work offline?

Yes. A static audit reads files already on your disk and writes reports next to them. It does not open the network and it does not call a model. Browser mode is different: it opens the page you name, and that page may load its own resources. The static path works with the network off.

Checked on 2026-12-30. Browser mode is documented separately.
