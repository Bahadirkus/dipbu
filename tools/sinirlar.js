/* Paylaşılan sınırlar: ürün yenileme (tools/feed/run.js) ile veri doğrulayıcı (tools/validate.js) aynı sayıyı buradan okur.
   Sınır değişecekse yalnızca burası değişir; doğrulayıcının sınırı yenilemenin kestiği sayıdan ayrı kalmaz. */
"use strict";
module.exports = {
  // data/products.js'te mağaza başına en çok ürün: run.js Dipbu onaylıları bu sayıda keser (büyük indirim günlerinde dosya
  // şişmesin); mağazanın indirim iddiasıyla gelenler (CAP_STORE) bunun altında kalır. validate.js fazlasını hata sayar.
  MAGAZA_URUN_EN_COK: 1400
};
