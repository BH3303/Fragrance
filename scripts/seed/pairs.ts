/**
 * Hand evaluation of all 136 pairs, re-judged against the verified note pyramids (Dec 2026).
 * P(lead, support, handCohesion, ratio, reason, risks?) - the lead is listed first, ratio = [lead, support].
 * The generator then applies the bridge-note bonus (shared orange blossom/neroli, lavender, vanilla,
 * cedar or musk in the heart or base) to get the final cohesion. Nothing is excluded: low cohesion
 * just ranks lower. Opening/drydown text is composed from the verified per-bottle phrases.
 */
export interface PairEval {
  ids: [string, string];
  hand: number;
  ratio: [number, number];
  reason: string;
  risks?: string[];
}
const P = (lead: string, sup: string, hand: number, ratio: [number, number], reason: string, risks: string[] = []): PairEval =>
  ({ ids: [lead, sup], hand, ratio, reason, risks });

export const pairs: PairEval[] = [
  // ---- Bleu de Chanel (gave away; kept as history) ----
  P('hero', 'bdc', 4, [2, 1], 'Smoky dry cedar brightened by BDC\'s citrus and smoothed by its ambery sandalwood.'),
  P('bdc', 'myslf', 3, [2, 1], 'BDC\'s citrus-cedar over MYSLF\'s peppery orange blossom; MYSLF\'s heavier base gains as BDC fades.'),
  P('bdc', 'hawas', 3, [2, 1], 'Ambery woods meet pear-saffron spice over similar musky-amber bases.'),
  P('polo67', 'bdc', 4, [2, 1], 'Polo\'s bergamot-pineapple freshness with BDC\'s smoother woods underneath.'),
  P('bdc', 'liquidbrun', 2, [2, 1], 'Fresh-ambery woods against dense praline; the EDP\'s tonka-vanilla gives it a bridge. You\'ve worn this one.', ['Liquid Brun can swamp BDC; keep it to one part in three.']),
  P('bdc', 'supremacy', 4, [2, 1], 'Citrus woods plus a pineapple-birch chypre: a classic blue-plus-fruity pairing.'),
  P('bdc', 'naxos', 2, [2, 1], 'Citrus-cedar against honey-tobacco; only the vanilla connects them.'),
  P('bdc', 'dynasty', 4, [2, 1], 'Citrus woods with spicy rooibos tea; dry and polished.'),
  P('bdc', 'puresoap', 3, [2, 1], 'BDC\'s woods over bar-soap freshness: a clean barbershop feel.'),
  P('bdc', 'bubblebath', 3, [2, 1], 'BDC carries; Bubble Bath adds a creamy post-shower layer.'),
  P('bdc', 'sculpture', 4, [2, 1], 'Shared citrus top; Sculpture adds creamy floral amber to BDC\'s woods.'),
  P('bdc', 'taif', 4, [2, 1], 'Citrus woods with Taif\'s ginger and creamy rose-tuberose.'),
  P('bdc', 'infini', 4, [2, 1], 'Infini softens BDC into a creamy musky wood.'),
  P('bdc', 'rochas', 2, [2, 1], 'Citrus woods against lavender-cappuccino; vanilla and cedar give some common ground.'),
  P('bdc', 'evoke', 5, [2, 1], 'Citrus woods and clean iris; one polished scent.', ['Too much Evoke goes powdery.']),
  // ---- Hero Parfum ----
  P('hero', 'myslf', 4, [2, 1], 'Smoky dry cedar with MYSLF\'s peppery vanilla-floral; dry meets creamy.'),
  P('hero', 'hawas', 5, [2, 1], 'Tested and loved: Hero\'s dry smoky woods hold Hawas\'s pear and saffron into one warm scent.'),
  P('hero', 'polo67', 3, [2, 1], 'Fresh bergamot-pineapple over dry cedar; casual and easy.'),
  P('hero', 'liquidbrun', 4, [2, 1], 'Hero\'s dry woods give Liquid Brun a spine; keep Liquid Brun small or it flattens Hero.', ['More than one part Liquid Brun flattens Hero into vanilla.']),
  P('hero', 'supremacy', 4, [2, 1], 'Cypriol smoke meets Supremacy\'s birch smoke; fruit on a dry woody base.'),
  P('hero', 'naxos', 4, [2, 1], 'Smoky cedar and honeyed tobacco: a dry-sweet cold-weather blend.'),
  P('hero', 'dynasty', 4, [2, 1], 'Spicy rooibos and suede on Hero\'s cedar; two strong woody performers.'),
  P('hero', 'puresoap', 3, [3, 1], 'Bar soap over dry cedar reads as clean barbershop wood if the soap stays in proportion.', ['The soap can read as a separate layer up close.']),
  P('hero', 'bubblebath', 3, [2, 1], 'Creamy soap foam under dry smoky woods: showered, then a wool coat.'),
  P('hero', 'sculpture', 4, [2, 1], 'Sculpture\'s lemon, orange blossom and tonka-amber soften and brighten Hero.'),
  P('taif', 'hero', 4, [2, 1], 'Taif\'s ginger and creamy rose lead over Hero\'s dry cedar floor.'),
  P('hero', 'infini', 4, [2, 1], 'Infini\'s creamy musk cloud softens Hero\'s dry woods.'),
  P('hero', 'rochas', 4, [2, 1], 'Milky coffee and lavender on smoky cedar.'),
  P('hero', 'evoke', 4, [2, 1], 'Iris and neroli tailor Hero\'s smoky cedar.', ['Too much Evoke goes powdery.']),
  // ---- MYSLF Le Parfum ----
  P('hawas', 'myslf', 3, [2, 1], 'Pear-saffron with peppery orange-blossom vanilla; both sweet.', ['Too sweet above about 70°F.']),
  P('polo67', 'myslf', 2, [2, 1], 'Aquatic pineapple freshness against a heavy vanilla-floral base; MYSLF smothers Polo.'),
  P('myslf', 'liquidbrun', 3, [2, 1], 'Orange blossom and vanilla in both; cohesive but very sweet and heavy.', ['Very sweet; cold weather only.']),
  P('myslf', 'supremacy', 3, [2, 1], 'Supremacy\'s pineapple and moss freshen MYSLF; orange blossom in both hearts.'),
  P('myslf', 'naxos', 3, [2, 1], 'Honey and orange-blossom vanilla go dense and sweet.', ['Cloying in warmth; cold evenings only.']),
  P('myslf', 'dynasty', 4, [2, 1], 'Spicy rooibos dries MYSLF\'s sweetness; the pepper and spice line up.'),
  P('myslf', 'puresoap', 2, [2, 1], 'Literal soap against heavy vanilla floral; orange blossom is the only link.'),
  P('myslf', 'bubblebath', 3, [2, 1], 'Creamy soap and creamy vanilla floral: a soft skin scent.'),
  P('myslf', 'sculpture', 3, [1, 1], 'Both lean on orange blossom; reads as one creamy floral but can go flat and soapy-sweet.'),
  P('taif', 'myslf', 4, [2, 1], 'Taif\'s ginger and rose-tuberose lead; MYSLF deepens the vanilla base.'),
  P('myslf', 'infini', 4, [2, 1], 'Infini\'s creamy musk lightens MYSLF without fighting it.'),
  P('rochas', 'myslf', 3, [2, 1], 'Milky coffee with orange-blossom vanilla, like a floral latte.', ['Can get sweet and dense.']),
  P('myslf', 'evoke', 4, [2, 1], 'Orange blossom and neroli connect; iris adds a clean powder to the vanilla.', ['Can turn powdery-sweet.']),
  // ---- Hawas London ----
  P('hawas', 'polo67', 3, [2, 1], 'Pear and pineapple fruit; Polo freshens Hawas\'s spice.'),
  P('hawas', 'liquidbrun', 3, [2, 1], 'Spice and vanilla in both; very sweet.', ['Too sweet easily; cold weather only.']),
  P('hawas', 'supremacy', 3, [2, 1], 'Two fruity scents over musky-amber bases.', ['Fruit-on-fruit can feel busy.']),
  P('hawas', 'naxos', 2, [2, 1], 'Fruit-spice plus honey-tobacco turns cloying.'),
  P('dynasty', 'hawas', 3, [2, 1], 'Raspberry-rooibos and pear-saffron spice blend into a fruity spiced tea.'),
  P('hawas', 'puresoap', 1, [2, 1], 'Spicy fruit and bar soap clash; smells like fruity shampoo.'),
  P('hawas', 'bubblebath', 2, [2, 1], 'Rose in both, but sweet spice on creamy soap goes shampoo-like.'),
  P('hawas', 'sculpture', 3, [2, 1], 'Pear and citrus with rose and amber in both; bright and sweet.', ['Sweet stacking in heat.']),
  P('taif', 'hawas', 3, [2, 1], 'Ginger-citrus and pear-saffron, with rose in both hearts.'),
  P('hawas', 'infini', 3, [2, 1], 'Infini\'s musk cloud softens Hawas.'),
  P('hawas', 'rochas', 2, [2, 1], 'Pear-saffron spice against lavender-cappuccino; little in common.'),
  P('hawas', 'evoke', 4, [2, 1], 'Evoke\'s iris and neroli dry out and tidy Hawas\'s sweetness.'),
  // ---- Polo 67 ----
  P('polo67', 'liquidbrun', 1, [2, 1], 'Light aquatic freshness gets buried under heavy praline.'),
  P('supremacy', 'polo67', 4, [2, 1], 'Pineapple in both; Supremacy adds musky moss depth to Polo.'),
  P('polo67', 'naxos', 1, [2, 1], 'Aquatic pineapple against honey-tobacco: no shared ground.'),
  P('polo67', 'dynasty', 3, [2, 1], 'Bergamot and clary sage in both; fresh fruit over spiced tea.'),
  P('polo67', 'puresoap', 3, [2, 1], 'Aquatic citrus and soap: laundry-fresh.'),
  P('polo67', 'bubblebath', 3, [2, 1], 'Fresh citrus over creamy soap; soft and clean.'),
  P('sculpture', 'polo67', 3, [2, 1], 'Citrus and geranium in both; a light citrus fougère.'),
  P('polo67', 'taif', 3, [2, 1], 'Bergamot-pineapple with ginger; fresh with a floral turn.'),
  P('polo67', 'infini', 4, [2, 1], 'Aquatic notes in both; an easy clean summer scent.'),
  P('polo67', 'rochas', 1, [2, 1], 'Aquatic pineapple and milky coffee clash.'),
  P('polo67', 'evoke', 3, [2, 1], 'Citrus and geranium in both; fresh iris.'),
  // ---- Liquid Brun ----
  P('supremacy', 'liquidbrun', 2, [2, 1], 'Fruity smoky chypre against praline vanilla; muddy.'),
  P('liquidbrun', 'naxos', 3, [2, 1], 'Cinnamon and vanilla in both; cohesive but extremely heavy.', ['Extremely sweet and heavy; under 40°F only.']),
  P('dynasty', 'liquidbrun', 3, [2, 1], 'Spiced rooibos plus cinnamon-vanilla reads like a chai latte.', ['Liquid Brun can swallow the tea.']),
  P('liquidbrun', 'puresoap', 1, [2, 1], 'Soap and praline: the worst kind of contrast.'),
  P('liquidbrun', 'bubblebath', 1, [2, 1], 'Creamy soap and dense gourmand clash.'),
  P('sculpture', 'liquidbrun', 3, [2, 1], 'Sculpture\'s citrus and orange blossom lift Liquid Brun; tonka-amber meets vanilla.', ['Sweet.']),
  P('taif', 'liquidbrun', 3, [2, 1], 'Ginger-citrus lifts Liquid Brun; keep Taif leading.', ['Too sweet if Liquid Brun leads.']),
  P('liquidbrun', 'infini', 2, [2, 1], 'Creamy musk mostly disappears under praline.'),
  P('rochas', 'liquidbrun', 4, [2, 1], 'Milky coffee plus cinnamon vanilla: a spiced latte.', ['Very sweet; cold weather only.']),
  P('evoke', 'liquidbrun', 3, [2, 1], 'Iris and vanilla is a classic pairing; Evoke must lead to avoid dessert.', ['Can get powdery-sweet.']),
  // ---- Supremacy ----
  P('supremacy', 'naxos', 1, [2, 1], 'Fruity-smoky freshness and honey tobacco clash.'),
  P('supremacy', 'dynasty', 3, [2, 1], 'Pineapple-birch with spiced rooibos.'),
  P('supremacy', 'puresoap', 2, [2, 1], 'Smoky fruit and soap feel unrelated.'),
  P('supremacy', 'bubblebath', 2, [2, 1], 'Smoky fruit and creamy soap don\'t connect.'),
  P('supremacy', 'sculpture', 3, [2, 1], 'Pineapple with citrus and orange blossom; fresh and friendly.'),
  P('taif', 'supremacy', 4, [2, 1], 'Ginger-citrus with pineapple-birch: fresh and sunny.'),
  P('supremacy', 'infini', 4, [2, 1], 'Creamy musk extends Supremacy\'s fresh fruit.'),
  P('supremacy', 'rochas', 1, [2, 1], 'Fruit-smoke and coffee clash.'),
  P('evoke', 'supremacy', 3, [2, 1], 'Iris with fruity moss; interesting but a bit odd.'),
  // ---- Naxos ----
  P('dynasty', 'naxos', 3, [2, 1], 'Honey and rooibos: honeyed red tea.'),
  P('naxos', 'puresoap', 1, [2, 1], 'Honey tobacco and soap clash.'),
  P('naxos', 'bubblebath', 1, [2, 1], 'Honey tobacco on creamy soap is disjointed.'),
  P('sculpture', 'naxos', 2, [2, 1], 'Citrus-floral amber against honey-tobacco; only the tonka connects them.'),
  P('taif', 'naxos', 2, [2, 1], 'Fresh ginger and honey-tobacco don\'t settle together.'),
  P('naxos', 'infini', 2, [2, 1], 'Creamy musk mostly disappears under Naxos.'),
  P('rochas', 'naxos', 4, [2, 1], 'Lavender tops and vanilla bases in both: coffee, honey and tobacco.', ['Sweet; cold only.']),
  P('naxos', 'evoke', 2, [2, 1], 'Clean iris powder fights honey-tobacco; reads dusty.'),
  // ---- Dynasty ----
  P('dynasty', 'puresoap', 3, [2, 1], 'Dynasty\'s soapy-clean side meets bar soap.'),
  P('dynasty', 'bubblebath', 3, [2, 1], 'Spiced tea over creamy soapy musk.'),
  P('sculpture', 'dynasty', 3, [2, 1], 'Citrus florals over spiced tea.'),
  P('taif', 'dynasty', 4, [2, 1], 'Ginger in both; creamy rose over rooibos.'),
  P('dynasty', 'infini', 4, [2, 1], 'Creamy musk softens the spiced tea; very easy-wearing.'),
  P('rochas', 'dynasty', 2, [2, 1], 'Coffee and tea compete, though raspberry overlaps.'),
  P('dynasty', 'evoke', 4, [2, 1], 'Spiced tea and iris: refined, quiet, office-friendly.'),
  // ---- Pure Soap ----
  P('bubblebath', 'puresoap', 3, [2, 1], 'Two distinct soaps: Pure Soap adds bar-soap crispness to Bubble Bath\'s cream.', ['Reads simply as "soap"; not much more than either alone.']),
  P('sculpture', 'puresoap', 2, [2, 1], 'Creamy amber sweetness and literal soap feel disjointed.'),
  P('taif', 'puresoap', 2, [2, 1], 'Creamy rose-vanilla and bar soap don\'t connect.'),
  P('infini', 'puresoap', 4, [2, 1], 'Soap and creamy musk: clean laundry.'),
  P('rochas', 'puresoap', 1, [2, 1], 'Coffee and soap clash.'),
  P('evoke', 'puresoap', 4, [2, 1], 'Evoke turns soapy anyway; clean powder, like a fresh shirt.'),
  // ---- Bubble Bath ----
  P('sculpture', 'bubblebath', 4, [2, 1], 'Sculpture leads; Bubble Bath adds creamy clean skin.'),
  P('taif', 'bubblebath', 3, [2, 1], 'Ginger-citrus and rose over creamy soap.'),
  P('bubblebath', 'infini', 4, [2, 1], 'Creamy soap with a creamy musk cloud; post-shower.'),
  P('rochas', 'bubblebath', 2, [2, 1], 'Coffee-vanilla on creamy soap gets confused.'),
  P('evoke', 'bubblebath', 4, [2, 1], 'Clean iris and creamy soap; better than adding Infini too.'),
  // ---- Sculpture ----
  P('sculpture', 'taif', 3, [2, 1], 'Two citrus-orange-blossom openings into creamy bases.'),
  P('sculpture', 'infini', 4, [2, 1], 'Infini softens Sculpture into a clean creamy floral.'),
  P('rochas', 'sculpture', 3, [2, 1], 'Creamy amber in both bases; Sculpture brightens the coffee.'),
  P('evoke', 'sculpture', 4, [2, 1], 'Clean iris with citrus-floral cream.'),
  // ---- Taif ----
  P('taif', 'infini', 4, [2, 1], 'Infini spreads Taif\'s rose-tuberose musk into a soft cloud.'),
  P('rochas', 'taif', 2, [2, 1], 'Coffee and ginger-rose compete.'),
  P('evoke', 'taif', 3, [2, 1], 'Pepper and neroli connect with ginger and orange blossom.'),
  // ---- Infini ----
  P('rochas', 'infini', 3, [2, 1], 'Creamy musk lightens Rochas\'s milky coffee.'),
  P('evoke', 'infini', 4, [2, 1], 'Clean iris with a creamy musk cloud; the hot-and-humid pick.'),
  // ---- Rochas ----
  P('rochas', 'evoke', 2, [2, 1], 'Powdery iris with milky coffee can go dusty; forearm-test first.', ['Coffee plus powder can go dusty or muddy; forearm-test first.']),
  // ---- Gulf Orchid Mango Ice (new, Dec 2026) ----
  P('bdc', 'mangoice', 3, [2, 1], 'BDC\'s citrus woods with a juicy mango-ginger top; a fruity summer edge, though Mango Ice\'s caramel base sits sweeter than BDC.'),
  P('hero', 'mangoice', 3, [2, 1], 'Dry smoky cedar under juicy mango, a fruity-woody pairing where Hero keeps the sweetness in check.'),
  P('myslf', 'mangoice', 2, [2, 1], 'Two sweet vanilla bases; mango over orange-blossom vanilla turns syrupy.', ['Gets very sweet; keep Mango Ice light.']),
  P('hawas', 'mangoice', 3, [2, 1], 'Pear and mango over warm amber: juicy and loud, sweet in the drydown.'),
  P('polo67', 'mangoice', 4, [2, 1], 'Pineapple and mango: a tropical citrus-fruit pairing; Polo\'s vetiver dries out the caramel.'),
  P('liquidbrun', 'mangoice', 1, [2, 1], 'Iced mango gets buried under praline and cinnamon.'),
  P('supremacy', 'mangoice', 4, [2, 1], 'Pineapple-apple chypre with mango: fruitier and creamier, with Supremacy\'s moss keeping it dry.'),
  P('naxos', 'mangoice', 1, [2, 1], 'Iced mango against honey-tobacco: no shared ground.'),
  P('dynasty', 'mangoice', 3, [2, 1], 'Ginger in both; spiced red tea with a mango-raspberry fruit lift.'),
  P('mangoice', 'puresoap', 2, [2, 1], 'Bar soap and sweet mango read as fruity shampoo.'),
  P('bubblebath', 'mangoice', 3, [2, 1], 'Creamy coconut-milk musk with mango: a tropical smoothie feel.'),
  P('sculpture', 'mangoice', 3, [2, 1], 'Lemon and orange blossom with mango; bright citrus-fruit over creamy amber.'),
  P('taif', 'mangoice', 4, [2, 1], 'Ginger and lemon in both; mango adds juicy fruit to Taif\'s citrus-rose.'),
  P('mangoice', 'infini', 4, [1, 1], 'Infini\'s creamy musk softens the mango into a clean fruity musk.'),
  P('rochas', 'mangoice', 2, [2, 1], 'Vanilla links them, but milky coffee and iced mango clash.'),
  P('evoke', 'mangoice', 3, [2, 1], 'Clean iris with juicy mango: powdery-fresh with a fruity lift.'),
];
