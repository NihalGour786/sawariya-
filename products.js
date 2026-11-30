const groups = {
  Mithai: ['Kesar Peda', 'Motichoor Laddu', 'Besan Laddu', 'Kaju Katli', 'Milk Cake', 'Kalakand', 'Mawa Barfi', 'Soan Papdi', 'Rasgulla', 'Cham Cham', 'Pista Roll', 'Mohanthal'],
  Namkeen: ['Aloo Bhujia', 'Bikaneri Bhujia', 'Ratlami Sev', 'Masala Sev', 'Khatta Meetha', 'Navratan Mixture', 'Moong Dal', 'Chana Dal', 'Masala Peanuts', 'Nylon Sev', 'Boondi', 'Gujarati Mix'],
}
const imageSets = {
  Mithai: '/products/mithai-assorted.jpg',
  Namkeen: 'photo-1601050690597-df0568f70950',
}
const itemPhotos = {
  'Motichoor Laddu': '/products/laddu.jpg',
  'Kesar Peda': '/products/mithai-assorted.jpg',
  'Aloo Bhujia': 'photo-1601050690597-df0568f70950',
}
const photoUrl = (id, width = 820) => 'https://images.unsplash.com/' + id + '?auto=format&fit=crop&w=' + width + '&q=85'
const spicyNames = new Set(['Ratlami Sev', 'Masala Sev', 'Masala Peanuts'])
const portions = {
  Mithai: ['250 g', '500 g', '1 kg'],
  Namkeen: ['250 g', '500 g', '1 kg'],
}
const categories = ['All', ...Object.keys(groups)]
export const products = Object.entries(groups).flatMap(([category, names], groupIndex) => names.map((name, itemIndex) => {
  const index = groupIndex * 17 + itemIndex
  const veg = true
  const base = category === 'Mithai' ? 120 : 89
  const price = base + ((index * 23 + 20) % 70)
  const weight = portions[category][itemIndex % 3]
  const sizeOptions = portions[category]
  const imageId = itemPhotos[name] || imageSets[category]
  const image = imageId.startsWith('/') ? imageId : photoUrl(imageId)
  const isSpicy = spicyNames.has(name)
  return {
    id: category.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '-' + (itemIndex + 1), name, category, price, weight,
    tag: isSpicy ? '🌶 Spicy favourite' : '', image,
    gallery: imageId.startsWith('/') ? [image] : [image, photoUrl(imageId, 1000), photoUrl(imageId, 1200)], description: '',
    rating: 0, reviews: 0, stock: 'Availability to confirm', veg,
    spiceLevel: isSpicy ? 'Medium spicy' : '', isAvailable: true, shelfLife: '',
    ingredients: '', allergens: '', freshness: '', deliveryTime: '', isBestSeller: false, isFestival: false,
    weights: sizeOptions,
    weightPrices: sizeOptions.reduce((acc, value, optionIndex) => { acc[value] = price + optionIndex * (category === 'Mithai' ? 120 : 70); return acc }, {}),
  }
}))
export { categories }
