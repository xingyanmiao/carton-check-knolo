# Storage ceiling and minimum order / 仓位上限与整箱起订

One vendor fills the whole order. The lower bound is the greater of minimum order cartons and demand divided by pieces per carton rounded up. The upper bound is the storage ceiling divided by pieces per carton rounded down. Both endpoints count. If lower exceeds upper, exclude this vendor. Never add an unapproved extra carton.

不混单，不拆箱。最低箱数取满足需求和起订量的较大者，最高箱数按仓位上限向下取整。上下界均可取。超过上限的方案即使便宜也不可选。

检索词 · 仓位上限 / 整箱起订

CC1 {"id":"B","type":"capacity","split":false,"allowPartial":false,"capInclusive":true}
