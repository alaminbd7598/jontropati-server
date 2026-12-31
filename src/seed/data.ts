import type { CATEGORIES, CONDITIONS, EquipmentStatus, RentalType } from "../types.js";

const photo = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&h=900&q=75`;

export const OWNERS = [
  { key: "padma", name: "Padma Machinery Yard", phone: "+880 1700-000101", address: "Tongi Industrial Area, Gazipur" },
  { key: "aloghor", name: "Aloghor Studio Rentals", phone: "+880 1700-000102", address: "Mirpur 10, Dhaka" },
  { key: "krishi", name: "Krishi Sathi Hire", phone: "+880 1700-000103", address: "Shibganj, Bogura" },
];

export const CUSTOMERS = [
  { key: "nusrat", name: "Nusrat Jahan", phone: "+880 1700-000201", address: "Uttara Sector 7, Dhaka" },
  { key: "rafiq", name: "Rafiq Hasan", phone: "+880 1700-000202", address: "Agrabad, Chattogram" },
  { key: "tania", name: "Tania Akter", phone: "+880 1700-000203", address: "Zindabazar, Sylhet" },
  { key: "imran", name: "Imran Kabir", phone: "+880 1700-000204", address: "Shaheb Bazar, Rajshahi" },
];

interface SeedItem {
  key: string;
  owner: string;
  name: string;
  category: (typeof CATEGORIES)[number];
  location: string;
  price: number;
  rentalType: RentalType;
  quantity: number;
  condition: (typeof CONDITIONS)[number];
  brand: string;
  model: string;
  image: string;
  description: string;
  terms: string;
  status?: EquipmentStatus;
}

const SITE_TERMS =
  "Fuel is paid by the customer. A trained operator must run the machine. Return it washed. Damage caused by misuse is charged at repair cost. Free cancellation up to 24 hours before the start date.";
const STUDIO_TERMS =
  "Bring a photo ID at handover. Test the kit before you leave. Return every part in its case. Lost or broken parts are charged at replacement cost. Free cancellation up to 24 hours before the start date.";
const ROAD_TERMS =
  "The driver needs a valid licence. Return the vehicle with the same fuel level. Traffic fines are paid by the customer. Tell the owner before you leave the division. Free cancellation up to 24 hours before the start date.";
const FARM_TERMS =
  "Fuel is paid by the customer. Our operator can come along for an extra daily fee. Clean off mud and straw before return. Free cancellation up to 24 hours before the start date.";
const EVENT_TERMS =
  "Delivery and setup inside the city are included. Keep the equipment under cover in rain. Our crew takes it down after the event. Free cancellation up to 48 hours before the start date.";

export const ITEMS: SeedItem[] = [
  {
    key: "excavator-20t", owner: "padma", name: "20-Tonne Crawler Excavator", category: "Construction Equipment",
    location: "Gazipur", price: 14500, rentalType: "Daily", quantity: 2, condition: "Excellent", brand: "Hyundai", model: "Robex 210",
    image: photo("1580901369227-308f6f40bdeb"), terms: SITE_TERMS,
    description: "A steady digger for foundations, ponds and drainage work. It comes with a one cubic metre bucket and reaches about 6.5 metres deep. Serviced before every rental, with the service record in the cab.",
  },
  {
    key: "excavator-quarry", owner: "padma", name: "Heavy Quarry Excavator", category: "Construction Equipment",
    location: "Sylhet", price: 82000, rentalType: "Weekly", quantity: 1, condition: "Good", brand: "Liebherr", model: "R 944",
    image: photo("1505833464198-4993b36cdfab"), terms: SITE_TERMS,
    description: "Built for stone, sand and hard ground. The rock bucket and long tracks keep it stable on loose slopes. Best for road base, quarry loading and large earth moving jobs of a week or more.",
  },
  {
    key: "concrete-mixer", owner: "padma", name: "Portable Concrete Mixer", category: "Construction Equipment",
    location: "Dhaka", price: 1200, rentalType: "Daily", quantity: 5, condition: "Good", brand: "Imer", model: "Syntesi 190",
    image: photo("1791139874313-446d55f665f5"), terms: SITE_TERMS,
    description: "A tow-behind mixer for house builds, floors and repairs. One batch fills about three wheelbarrows. Two people can move it on site, and it runs on a normal power line.",
  },
  {
    key: "forklift", owner: "padma", name: "3-Tonne Warehouse Forklift", category: "Construction Equipment",
    location: "Chattogram", price: 21000, rentalType: "Weekly", quantity: 3, condition: "Excellent", brand: "Nissan", model: "1F2",
    image: photo("1697163253622-91902b24a271"), terms: SITE_TERMS,
    description: "Lifts three tonnes up to three metres. Good for unloading containers and stacking pallets in a warehouse or yard. Solid tyres, side shift and working lights are included.",
  },
  {
    key: "lumix", owner: "aloghor", name: "Lumix Camera with Zoom Lens", category: "Photography Equipment",
    location: "Dhaka", price: 1800, rentalType: "Daily", quantity: 4, condition: "Excellent", brand: "Panasonic", model: "Lumix G9",
    image: photo("1616423640778-28d1b53229bd"), terms: STUDIO_TERMS,
    description: "A quick, light camera for weddings, travel and video. The kit has a bright zoom lens, two batteries, a charger, a 64 GB card and a padded bag. We clean the sensor after every return.",
  },
  {
    key: "cinema-lens", owner: "aloghor", name: "Fast Prime Portrait Lens", category: "Photography Equipment",
    location: "Dhaka", price: 900, rentalType: "Daily", quantity: 3, condition: "New", brand: "Canon", model: "EF 85mm f/1.2L",
    image: photo("1512790182412-b19e6d62bc39"), terms: STUDIO_TERMS,
    description: "Soft backgrounds and sharp eyes, even in low light. Fits Canon EF bodies, and an RF adapter is in the box if you need one. Popular for portraits, product shots and wedding stages.",
  },
  {
    key: "drone-mavic", owner: "aloghor", name: "Foldable Camera Drone", category: "Photography Equipment",
    location: "Cox's Bazar", price: 3500, rentalType: "Daily", quantity: 2, condition: "Excellent", brand: "DJI", model: "Mavic Pro",
    image: photo("1507582020474-9a35b7d455d9"), terms: STUDIO_TERMS + " The customer must get any flying permission the area needs.",
    description: "Smooth 4K video from the air in a body that fits a small bag. Three batteries give about an hour of flying. We show you the controls at handover, and spare propellers are included.",
  },
  {
    key: "softbox", owner: "aloghor", name: "Studio Softbox Light Set", category: "Photography Equipment",
    location: "Dhaka", price: 6500, rentalType: "Weekly", quantity: 3, condition: "Good", brand: "Godox", model: "SL-60W Twin Kit",
    image: photo("1783867174124-780be26c435e"), terms: STUDIO_TERMS,
    description: "Two strong lights with large octagonal softboxes and heavy stands. Gives a clean, even look for interviews, product photos and small studio shoots. It sets up in about fifteen minutes.",
  },
  {
    key: "pickup-tacoma", owner: "padma", name: "4x4 Pickup Truck", category: "Vehicles & Transportation",
    location: "Dhaka", price: 7500, rentalType: "Daily", quantity: 2, condition: "Excellent", brand: "Toyota", model: "Tacoma TRD",
    image: photo("1559416523-140ddc3d238c"), terms: ROAD_TERMS,
    description: "Carries people and tools to sites that normal cars can't reach. Four-wheel drive, five seats and a load bed for about 600 kg. Air conditioning and a spare wheel are checked before pickup.",
  },
  {
    key: "cargo-van", owner: "padma", name: "Cargo Van for Moving", category: "Vehicles & Transportation",
    location: "Dhaka", price: 4800, rentalType: "Daily", quantity: 3, condition: "Good", brand: "Volkswagen", model: "Transporter",
    image: photo("1694715669993-ea0022b470f7"), terms: ROAD_TERMS,
    description: "The easy way to move a flat, a shop or event goods across the city. A low floor and wide side door make loading simple. Straps and moving blankets are in the van.",
  },
  {
    key: "tractor", owner: "krishi", name: "Field Tractor, 110 HP", category: "Agriculture Equipment",
    location: "Bogura", price: 5200, rentalType: "Daily", quantity: 3, condition: "Excellent", brand: "John Deere", model: "6110M",
    image: photo("1594771804886-a933bb2d609b"), terms: FARM_TERMS,
    description: "Pulls ploughs, trailers and balers without a struggle. The closed cab keeps dust out during long days. Ask us about a rotavator or trailer, which we can send with the tractor.",
  },
  {
    key: "harvester", owner: "krishi", name: "Combine Harvester", category: "Agriculture Equipment",
    location: "Dinajpur", price: 165000, rentalType: "Weekly", quantity: 1, condition: "Good", brand: "John Deere", model: "S660",
    image: photo("1635174815612-fd9636f70146"), terms: FARM_TERMS,
    description: "Cuts, threshes and cleans grain in one pass, so a large field is done in a day. Works well with rice, wheat and maize. Book early for the harvest months, because dates fill fast.",
  },
  {
    key: "sprayer", owner: "krishi", name: "Self-Propelled Crop Sprayer", category: "Agriculture Equipment",
    location: "Rangpur", price: 48000, rentalType: "Weekly", quantity: 1, condition: "Good", brand: "John Deere", model: "4730",
    image: photo("1530267981375-f0de937f5f13"), terms: FARM_TERMS,
    description: "Wide folding arms spray many rows at once and keep the driver away from the chemicals. The high body passes over young crops without harm. The tank is washed before every rental.",
  },
  {
    key: "projector", owner: "aloghor", name: "Full HD Event Projector", category: "Electronics",
    location: "Dhaka", price: 1500, rentalType: "Daily", quantity: 6, condition: "Excellent", brand: "Epson", model: "EH-TW750",
    image: photo("1535016120720-40c646be5580"), terms: STUDIO_TERMS,
    description: "Bright enough for a lit meeting room and sharp enough for film night. Comes with an HDMI cable, remote control and a carry bag. A 100-inch folding screen can be added on request.",
  },
  {
    key: "macbook", owner: "aloghor", name: "MacBook Pro for Editing", category: "Electronics",
    location: "Sylhet", price: 18500, rentalType: "Monthly", quantity: 5, condition: "Good", brand: "Apple", model: "MacBook Pro 13",
    image: photo("1587560699334-cc4ff634909a"), terms: STUDIO_TERMS + " We erase the disk after every return, so keep a copy of your files.",
    description: "A dependable laptop for video editing, design courses and short office projects. It has 16 GB of memory and a fresh battery. Arrives with a clean system, charger and sleeve.",
  },
  {
    key: "marquee", owner: "krishi", name: "Large Event Marquee", category: "Event Equipment",
    location: "Rajshahi", price: 26000, rentalType: "Daily", quantity: 2, condition: "Excellent", brand: "Röder", model: "P-Series 15m",
    image: photo("1675376616537-c8aa9ddc9977"), terms: EVENT_TERMS,
    description: "Seats about 250 guests under one clear roof with no poles in the middle. The side walls have windows and roll up in warm weather. Our crew needs half a day to put it up.",
  },
  {
    key: "line-array", owner: "aloghor", name: "Concert Line Array Speakers", category: "Event Equipment",
    location: "Dhaka", price: 32000, rentalType: "Daily", quantity: 2, condition: "Excellent", brand: "JBL", model: "VRX932LA",
    image: photo("1563680401337-b77b5e0be9f7"), terms: EVENT_TERMS,
    description: "Clear sound for up to a thousand people, indoors or outside. The set has eight speakers, amplifiers, a mixer and all cables. A sound engineer comes along for the day.",
  },
  {
    key: "garden-seating", owner: "krishi", name: "Garden Wedding Seating Set", category: "Event Equipment",
    location: "Sylhet", price: 9500, rentalType: "Daily", quantity: 4, condition: "Good", brand: "Lifetime", model: "Garden 100",
    image: photo("1653518882586-588362773209"), terms: EVENT_TERMS,
    description: "One hundred folding chairs and two shade canopies for outdoor ceremonies. Everything is washed and checked before it leaves us. Set out in rows or circles, as you prefer.",
  },
  {
    key: "ford-pickup", owner: "padma", name: "Double Cab Pickup Truck", category: "Vehicles & Transportation",
    location: "Chattogram", price: 145000, rentalType: "Monthly", quantity: 1, condition: "Excellent", brand: "Ford", model: "F-150",
    image: photo("1551830820-330a71b99659"), terms: ROAD_TERMS, status: "pending",
    description: "A comfortable long-term truck for project teams. Five seats, a covered load bed and low running costs on the highway. Monthly rental includes one service visit.",
  },
  {
    key: "phantom-drone", owner: "aloghor", name: "Survey Drone with Camera", category: "Photography Equipment",
    location: "Khulna", price: 4200, rentalType: "Daily", quantity: 1, condition: "Good", brand: "DJI", model: "Phantom 4",
    image: photo("1473968512647-3e447244af8f"), terms: STUDIO_TERMS, status: "pending",
    description: "Steady in wind and easy to fly, so it suits land surveys and building checks. The kit has four batteries and a landing pad. Photos carry location data for mapping software.",
  },
  {
    key: "old-mixer", owner: "padma", name: "Used Drum Mixer", category: "Construction Equipment",
    location: "Khulna", price: 600, rentalType: "Daily", quantity: 1, condition: "Fair", brand: "Local", model: "Drum 140",
    image: photo("1588415796310-b9a124beabb0"), terms: SITE_TERMS, status: "rejected",
    description: "An older drum mixer for small repair jobs. It works, but the guard on the gear is missing and has to be replaced first. Listed at a low price for that reason.",
  },
];

/** `ago` is how many days before today the rental started. */
export const RENTALS: { item: string; customer: string; ago: number; days: number; quantity: number; review?: [number, string] }[] = [
  { item: "concrete-mixer", customer: "imran", ago: 332, days: 6, quantity: 2 },
  { item: "lumix", customer: "tania", ago: 301, days: 4, quantity: 1 },
  { item: "tractor", customer: "rafiq", ago: 268, days: 5, quantity: 1 },
  { item: "projector", customer: "nusrat", ago: 240, days: 2, quantity: 2 },
  { item: "cargo-van", customer: "imran", ago: 233, days: 1, quantity: 1 },
  { item: "marquee", customer: "tania", ago: 205, days: 2, quantity: 1, review: [5, "The crew put the marquee up on time, and it stayed dry inside through heavy rain. Our guests loved it."] },
  { item: "excavator-20t", customer: "rafiq", ago: 176, days: 6, quantity: 1, review: [5, "Clean machine with a full service record in the cab. We finished the foundation two days early."] },
  { item: "macbook", customer: "nusrat", ago: 171, days: 30, quantity: 2 },
  { item: "drone-mavic", customer: "tania", ago: 142, days: 3, quantity: 1, review: [4, "Easy to fly, and the extra batteries were a big help. Pickup took a little longer than planned."] },
  { item: "line-array", customer: "imran", ago: 120, days: 1, quantity: 1 },
  { item: "tractor", customer: "imran", ago: 113, days: 7, quantity: 2, review: [5, "Strong tractor and an honest price. I could see the full cost for the week before I paid."] },
  { item: "forklift", customer: "rafiq", ago: 91, days: 14, quantity: 1 },
  { item: "softbox", customer: "nusrat", ago: 77, days: 7, quantity: 1 },
  { item: "lumix", customer: "nusrat", ago: 62, days: 3, quantity: 1, review: [5, "The camera looked new and the bag had everything in it. Booking took me about two minutes."] },
  { item: "excavator-20t", customer: "imran", ago: 55, days: 8, quantity: 1 },
  { item: "projector", customer: "rafiq", ago: 41, days: 3, quantity: 3 },
  { item: "pickup-tacoma", customer: "tania", ago: 33, days: 4, quantity: 1 },
  { item: "garden-seating", customer: "nusrat", ago: 24, days: 1, quantity: 2 },
  { item: "line-array", customer: "rafiq", ago: 15, days: 2, quantity: 1 },
  { item: "lumix", customer: "rafiq", ago: 9, days: 2, quantity: 2 },
  { item: "harvester", customer: "imran", ago: 2, days: 14, quantity: 1 },
];
