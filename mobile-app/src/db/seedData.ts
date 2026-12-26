export const INITIAL_CATEGORIES = [
  { id: 1, name: "Detergent Cake", display_order: 1 },
  { id: 2, name: "Detergent Powder", display_order: 2 },
  { id: 3, name: "Cleaning Powder", display_order: 3 },
  { id: 4, name: "Detergent Liquid", display_order: 4 },
  { id: 5, name: "Fabric Conditioner", display_order: 5 },
  { id: 6, name: "Dishwash Bar", display_order: 6 },
  { id: 7, name: "Scrubber", display_order: 7 },
] as const;

export interface SeedProduct {
  id: string;
  category_id: number;
  name: string;
  unit: string;
}

export const INITIAL_PRODUCTS: SeedProduct[] = [
  // 1. Detergent Cake
  { id: "prod-01", category_id: 1, name: "160G Detergent Soap", unit: "Pcs" },
  { id: "prod-02", category_id: 1, name: "160G Detergent White Soap", unit: "Pcs" },
  { id: "prod-03", category_id: 1, name: "160G Rose Detergent Soap", unit: "Pcs" },
  { id: "prod-04", category_id: 1, name: "160G Orange Detergent Soap", unit: "Pcs" },
  { id: "prod-05", category_id: 1, name: "160G 0001 Detergent Soap", unit: "Pcs" },
  { id: "prod-06", category_id: 1, name: "300G Collor Shine White", unit: "Pcs" },
  { id: "prod-07", category_id: 1, name: "240G Collor Shine Blue", unit: "Pcs" },
  { id: "prod-08", category_id: 1, name: "250G Max Power Detergent Soap", unit: "Pcs" },
  { id: "prod-09", category_id: 1, name: "225G Jumbo Detergent Soap", unit: "Pcs" },
  // 2. Detergent Powder
  { id: "prod-10", category_id: 2, name: "40G EC Washing Powder", unit: "Pcs" },
  { id: "prod-11", category_id: 2, name: "80G EC Washing Powder", unit: "Pcs" },
  { id: "prod-12", category_id: 2, name: "500G EC Washing Powder", unit: "Pcs" },
  { id: "prod-13", category_id: 2, name: "1KG EC Washing Powder", unit: "Pcs" },
  { id: "prod-14", category_id: 2, name: "1.5KG EC Washing Powder", unit: "Pcs" },
  { id: "prod-15", category_id: 2, name: "4KG EC Washing Powder", unit: "Pcs" },
  { id: "prod-16", category_id: 2, name: "5KG EC Washing Powder Rose", unit: "Pcs" },
  // 3. Cleaning Powder
  { id: "prod-17", category_id: 3, name: "300G Cleaning Powder", unit: "Pcs" },
  { id: "prod-18", category_id: 3, name: "400G Cleaning Powder", unit: "Pcs" },
  { id: "prod-19", category_id: 3, name: "1KG Cleaning Powder", unit: "Pcs" },
  // 4. Detergent Liquid
  { id: "prod-20", category_id: 4, name: "800ML EC Detergent Liquid", unit: "Pcs" },
  { id: "prod-21", category_id: 4, name: "1.75Ltr EC Detergent Liquid", unit: "Pcs" },
  { id: "prod-22", category_id: 4, name: "5Ltr EC Detergent Liquid (Pouch)", unit: "Pcs" },
  { id: "prod-23", category_id: 4, name: "4Ltr EC Rose Detergent Liquid", unit: "Pcs" },
  { id: "prod-24", category_id: 4, name: "5Ltr EC Detergent Liquid Blue (Bottle)", unit: "Pcs" },
  { id: "prod-25", category_id: 4, name: "5Ltr EC Lavender Detergent Liquid (Bottle)", unit: "Pcs" },
  { id: "prod-26", category_id: 4, name: "5Ltr EC Madura Malli Detergent Liquid (Bottle)", unit: "Pcs" },
  { id: "prod-27", category_id: 4, name: "6Ltr EC 0001 Detergent Liquid", unit: "Pcs" },
  // 5. Fabric Conditioner
  { id: "prod-28", category_id: 5, name: "18ML Fabcon", unit: "Pcs" },
  { id: "prod-29", category_id: 5, name: "800ML Fabcon", unit: "Pcs" },
  { id: "prod-30", category_id: 5, name: "19ML Fabcon", unit: "Pcs" },
  { id: "prod-31", category_id: 5, name: "35ML EC Detergent Liquid", unit: "Pcs" },
  { id: "prod-32", category_id: 5, name: "35ML EC Detergent Liquid", unit: "Pcs" },
  { id: "prod-33", category_id: 5, name: "40ML Fabcon", unit: "Pcs" },
  { id: "prod-34", category_id: 5, name: "40ML Fabcon", unit: "Pcs" },
  { id: "prod-35", category_id: 5, name: "35ML EC Detergent Liquid Lavender", unit: "Pcs" },
  { id: "prod-36", category_id: 5, name: "35ML EC Detergent Liquid Lavender", unit: "Pcs" },
  { id: "prod-37", category_id: 5, name: "80ML EC Detergent Liquid", unit: "Pcs" },
  { id: "prod-38", category_id: 5, name: "750ML Freshloo Toiler Clear (1+1)", unit: "Set" },
  { id: "prod-39", category_id: 5, name: "450ML Fexa Dishwash Liquid (1+1)", unit: "Set" },
  { id: "prod-40", category_id: 5, name: "1Ltr Bathroom & Floor Cleaner", unit: "Pcs" },
  // 6. Dishwash Bar
  { id: "prod-41", category_id: 6, name: "75G Dish Wash Soap", unit: "Pcs" },
  { id: "prod-42", category_id: 6, name: "160G Dish Wash Soap", unit: "Pcs" },
  { id: "prod-43", category_id: 6, name: "90G Dish Wash Bundle Pack (Set)", unit: "Set" },
  { id: "prod-44", category_id: 6, name: "160G 0001 Dish Wash Soap", unit: "Pcs" },
  { id: "prod-45", category_id: 6, name: "250G Dish Wash Round Soap", unit: "Pcs" },
  { id: "prod-46", category_id: 6, name: "500G Dish Wash Round Soap", unit: "Pcs" },
  // 7. Scrubber
  { id: "prod-47", category_id: 7, name: "Dishwash Green Scrubber", unit: "Pcs" },
  { id: "prod-48", category_id: 7, name: "Steel Scrubber", unit: "Pcs" },
  { id: "prod-49", category_id: 7, name: "Steel Scrubber", unit: "Pcs" },
  { id: "prod-50", category_id: 7, name: "Scrubber 2 in 1 Green", unit: "Pcs" },
];
