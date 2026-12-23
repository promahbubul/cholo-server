// Demo vehicles for pnpm seed:demo. Photos are from Wikimedia Commons
// (credits and licenses in IMAGE_CREDITS.md). "owner" is an index into DEMO_OWNERS.

export const DEMO_PASSWORD = "demo1234";

export const DEMO_OWNERS = [
  { name: "Rahim Motors", email: "demo.owner@cholo.com" },
  { name: "Karim Rentals", email: "demo.owner2@cholo.com" },
];

export const DEMO_CUSTOMER = { name: "Demo Customer", email: "demo.customer@cholo.com" };

// For reviewers: the README shares this login, so the real admin account stays private
export const DEMO_ADMIN = { name: "Demo Admin", email: "demo.admin@cholo.com" };

// Order matters: the seed lists the first vehicle as the newest (see seedDemo.ts),
// so cars and bikes alternate and the home page shows a mix.
export const DEMO_VEHICLES = [
  {
    "owner": 0,
    "title": "Toyota Corolla Axio 2018",
    "type": "car",
    "brand": "Toyota",
    "model": "Corolla Axio",
    "year": 2018,
    "pricePerDay": 3500,
    "location": "Dhaka",
    "seats": 5,
    "transmission": "automatic",
    "fuelType": "octane",
    "description": "A comfortable, fuel-efficient sedan for city trips. AC, clean interior, perfect for families.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/2006_Toyota_Corolla-Axio_02.jpg/960px-2006_Toyota_Corolla-Axio_02.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/4/42/Toyota_Corolla_Axio_%28E160%29_front.JPG/960px-Toyota_Corolla_Axio_%28E160%29_front.JPG"
    ]
  },
  {
    "owner": 0,
    "title": "Yamaha R15 V3",
    "type": "bike",
    "brand": "Yamaha",
    "model": "YZF-R15",
    "year": 2021,
    "pricePerDay": 1200,
    "location": "Dhaka",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Sporty 155cc bike with great handling. Helmet included.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/61/Yamaha_YZF-R15.jpg/960px-Yamaha_YZF-R15.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/e/e1/2014_Yamaha_YZF-R15.JPG/960px-2014_Yamaha_YZF-R15.JPG"
    ]
  },
  {
    "owner": 1,
    "title": "Toyota Allion 2017",
    "type": "car",
    "brand": "Toyota",
    "model": "Allion",
    "year": 2017,
    "pricePerDay": 4000,
    "location": "Chittagong",
    "seats": 5,
    "transmission": "automatic",
    "fuelType": "octane",
    "description": "Spacious sedan with a smooth ride. Great for business trips and airport pickups.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d2/Toyota_Allion_III_001.jpg/960px-Toyota_Allion_III_001.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/0/09/Toyota_Allion_IMG02.jpg/960px-Toyota_Allion_IMG02.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "Suzuki Gixxer 155",
    "type": "bike",
    "brand": "Suzuki",
    "model": "Gixxer",
    "year": 2020,
    "pricePerDay": 800,
    "location": "Chittagong",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Reliable naked bike for city rides. Good mileage, helmet included.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/33/Suzuki_Gixxer_negra.jpg/960px-Suzuki_Gixxer_negra.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b6/Suzuki_Gixxer_155cc_DD_black.jpg/960px-Suzuki_Gixxer_155cc_DD_black.jpg"
    ]
  },
  {
    "owner": 0,
    "title": "Honda Civic 2021",
    "type": "car",
    "brand": "Honda",
    "model": "Civic",
    "year": 2021,
    "pricePerDay": 5500,
    "location": "Dhaka",
    "seats": 5,
    "transmission": "automatic",
    "fuelType": "petrol",
    "description": "Modern sedan with a sporty feel, Apple CarPlay and great mileage.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b4/Honda_Civic_%282021%29_sedan_Sport_DSC_7054.jpg/960px-Honda_Civic_%282021%29_sedan_Sport_DSC_7054.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/87/Honda_Civic_%282021%29_sedan_Sport_DSC_7057.jpg/960px-Honda_Civic_%282021%29_sedan_Sport_DSC_7057.jpg"
    ]
  },
  {
    "owner": 0,
    "title": "Bajaj Pulsar 150",
    "type": "bike",
    "brand": "Bajaj",
    "model": "Pulsar",
    "year": 2019,
    "pricePerDay": 600,
    "location": "Sylhet",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Popular commuter bike, cheap to run. Perfect for exploring Sylhet.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f0/Red_Bajaj_Pulsar_outside_hotel_in_Goa.jpg/960px-Red_Bajaj_Pulsar_outside_hotel_in_Goa.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c4/Bajaj_Pulsar_200_NS.jpg/960px-Bajaj_Pulsar_200_NS.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "Toyota Noah 2019",
    "type": "car",
    "brand": "Toyota",
    "model": "Noah",
    "year": 2019,
    "pricePerDay": 6500,
    "location": "Sylhet",
    "seats": 8,
    "transmission": "automatic",
    "fuelType": "octane",
    "description": "8-seater microbus, ideal for group tours to tea gardens and waterfalls.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/2/20/Toyota_NOAH_Z_2WD_%286BA-MZRA90W-APXQH%29_front.jpg/960px-Toyota_NOAH_Z_2WD_%286BA-MZRA90W-APXQH%29_front.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8a/Toyota_Noah_TRD_2019.jpg/960px-Toyota_Noah_TRD_2019.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "Royal Enfield Classic 350",
    "type": "bike",
    "brand": "Royal Enfield",
    "model": "Classic 350",
    "year": 2022,
    "pricePerDay": 1800,
    "location": "Dhaka",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Classic cruiser for long weekend rides. Comfortable seat, strong engine.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/d/d5/Royal_Enfield_Classic_350_-_Gran_Via_-_Madrid_01.jpg/960px-Royal_Enfield_Classic_350_-_Gran_Via_-_Madrid_01.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/7/73/Royal_Enfield_Classic_350.jpg/960px-Royal_Enfield_Classic_350.jpg"
    ]
  },
  {
    "owner": 0,
    "title": "Mitsubishi Pajero 2012",
    "type": "car",
    "brand": "Mitsubishi",
    "model": "Pajero",
    "year": 2012,
    "pricePerDay": 9000,
    "location": "Cox's Bazar",
    "seats": 7,
    "transmission": "automatic",
    "fuelType": "diesel",
    "description": "Powerful 4x4 SUV for beach roads and hill tracts. Seats 7.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b8/%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D1%8B%2C_Mitsubishi_Pajero_%D0%B2%D0%BE_%D0%B4%D0%B2%D0%BE%D1%80%D0%B5_%D0%9A%D0%B0%D0%B7%D1%8B%D0%B1%D0%B5%D0%BA_%D0%B1%D0%B8-%D0%9D%D0%B0%D1%83%D1%80%D1%8B%D0%B7%D0%B1%D0%B0%D0%B9_%D0%B1%D0%B0%D1%82%D1%8B%D1%80%D0%B0.jpg/960px-%D0%90%D0%BB%D0%BC%D0%B0%D1%82%D1%8B%2C_Mitsubishi_Pajero_%D0%B2%D0%BE_%D0%B4%D0%B2%D0%BE%D1%80%D0%B5_%D0%9A%D0%B0%D0%B7%D1%8B%D0%B1%D0%B5%D0%BA_%D0%B1%D0%B8-%D0%9D%D0%B0%D1%83%D1%80%D1%8B%D0%B7%D0%B1%D0%B0%D0%B9_%D0%B1%D0%B0%D1%82%D1%8B%D1%80%D0%B0.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/1/19/Mitsubishi_Pajero_Sport_%283rd_generation%29_1X7A0409.jpg/960px-Mitsubishi_Pajero_Sport_%283rd_generation%29_1X7A0409.jpg"
    ]
  },
  {
    "owner": 0,
    "title": "Honda CBR150R",
    "type": "bike",
    "brand": "Honda",
    "model": "CBR150R",
    "year": 2020,
    "pricePerDay": 1000,
    "location": "Cox's Bazar",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Fully faired sports bike for the marine drive. Helmet included.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f6/CBR150R_from_Penang_Malaysia.JPG/960px-CBR150R_from_Penang_Malaysia.JPG",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a2/Honda_CBR150R_Repsol.jpg/960px-Honda_CBR150R_Repsol.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "Toyota Prius Hybrid 2020",
    "type": "car",
    "brand": "Toyota",
    "model": "Prius",
    "year": 2020,
    "pricePerDay": 4500,
    "location": "Dhaka",
    "seats": 5,
    "transmission": "automatic",
    "fuelType": "hybrid",
    "description": "Hybrid car that saves fuel in Dhaka traffic. Quiet and comfortable.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ad/Toyota_Prius_%28XW60%29_Plug-in_Hybrid_IMG_9905.jpg/960px-Toyota_Prius_%28XW60%29_Plug-in_Hybrid_IMG_9905.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Toyota_Prius_%28XW60%29_Plug-in_Hybrid_Automesse_Ludwigsburg_2023_1X7A0004.jpg/960px-Toyota_Prius_%28XW60%29_Plug-in_Hybrid_Automesse_Ludwigsburg_2023_1X7A0004.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "TVS Apache RTR 160 4V",
    "type": "bike",
    "brand": "TVS",
    "model": "Apache RTR 160",
    "year": 2021,
    "pricePerDay": 700,
    "location": "Khulna",
    "seats": 2,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Light and quick 160cc bike, easy for beginners.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/98/TVS_Apache_RTR_125_LC_2027.jpg/960px-TVS_Apache_RTR_125_LC_2027.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/6/6c/TVS_Apache_RTR_160_4V_%2853416%29.jpg/960px-TVS_Apache_RTR_160_4V_%2853416%29.jpg"
    ]
  },
  {
    "owner": 0,
    "title": "Suzuki Swift 2018",
    "type": "car",
    "brand": "Suzuki",
    "model": "Swift",
    "year": 2018,
    "pricePerDay": 2800,
    "location": "Rajshahi",
    "seats": 5,
    "transmission": "manual",
    "fuelType": "petrol",
    "description": "Small, easy to park hatchback. Budget friendly for daily use.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/9/9a/2018_Suzuki_Swift_SZ5_Boosterjet_SHVS_1.0_Front.jpg/960px-2018_Suzuki_Swift_SZ5_Boosterjet_SHVS_1.0_Front.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/a/a9/%D0%90%D1%81%D0%B2%D0%B5%D1%81%D1%82%D0%BE%D1%85%D0%BE%D1%80%D0%B8%2C_Suzuki_Swift_%D0%BD%D0%B0_25_%D0%9C%D0%B0%D1%80%D1%82%D0%B0-%D0%9C%D0%B0%D0%BA%D0%B5%D0%B4%D0%BE%D0%BD%D0%BE%D0%BC%D0%B0%D1%85%D0%BE%D0%BD%D0%B5.jpg/960px-%D0%90%D1%81%D0%B2%D0%B5%D1%81%D1%82%D0%BE%D1%85%D0%BE%D1%80%D0%B8%2C_Suzuki_Swift_%D0%BD%D0%B0_25_%D0%9C%D0%B0%D1%80%D1%82%D0%B0-%D0%9C%D0%B0%D0%BA%D0%B5%D0%B4%D0%BE%D0%BD%D0%BE%D0%BC%D0%B0%D1%85%D0%BE%D0%BD%D0%B5.jpg"
    ]
  },
  {
    "owner": 1,
    "title": "Nissan X-Trail 2022",
    "type": "car",
    "brand": "Nissan",
    "model": "X-Trail",
    "year": 2022,
    "pricePerDay": 7000,
    "location": "Khulna",
    "seats": 7,
    "transmission": "automatic",
    "fuelType": "petrol",
    "description": "Family SUV with lots of luggage space. Great for long highway trips.",
    "images": [
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/3/35/Nissan_X-Trail_%28T33%29_1X7A7179.jpg/960px-Nissan_X-Trail_%28T33%29_1X7A7179.jpg",
      "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Nissan_X-Trail_e-Power_1X7A7056.jpg/960px-Nissan_X-Trail_e-Power_1X7A7056.jpg"
    ]
  }
] as const;
