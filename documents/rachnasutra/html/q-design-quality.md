# How do I turn on the design-quality rules?

Add extends design-quality to the config, or pass --preset design-quality. The seven rules stay off by default, so a normal audit does not change. Each finding is low severity and needs a review. They fail a gate only when you raise the fail level to low.

Checked on 2026-12-30. See the rules reference.
