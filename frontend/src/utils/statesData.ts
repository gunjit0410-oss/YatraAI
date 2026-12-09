export interface IndianStateUT {
  name: string;
  type: 'State' | 'Union Territory';
  lat: number;
  lng: number;
}

export const INDIAN_STATES_AND_UTS: IndianStateUT[] = [
  // 28 States
  { name: 'Andhra Pradesh', type: 'State', lat: 16.5062, lng: 80.6480 },
  { name: 'Arunachal Pradesh', type: 'State', lat: 27.0844, lng: 93.6053 },
  { name: 'Assam', type: 'State', lat: 26.1445, lng: 91.7362 },
  { name: 'Bihar', type: 'State', lat: 25.5941, lng: 85.1376 },
  { name: 'Chhattisgarh', type: 'State', lat: 21.2514, lng: 81.6296 },
  { name: 'Goa', type: 'State', lat: 15.2993, lng: 74.1240 },
  { name: 'Gujarat', type: 'State', lat: 23.0225, lng: 72.5714 },
  { name: 'Haryana', type: 'State', lat: 29.0588, lng: 76.0856 },
  { name: 'Himachal Pradesh', type: 'State', lat: 31.1048, lng: 77.1734 },
  { name: 'Jharkhand', type: 'State', lat: 23.3441, lng: 85.3096 },
  { name: 'Karnataka', type: 'State', lat: 12.9716, lng: 77.5946 },
  { name: 'Kerala', type: 'State', lat: 9.9312, lng: 76.2673 },
  { name: 'Madhya Pradesh', type: 'State', lat: 23.2599, lng: 77.4126 },
  { name: 'Maharashtra', type: 'State', lat: 19.0760, lng: 72.8777 },
  { name: 'Manipur', type: 'State', lat: 24.8170, lng: 93.9368 },
  { name: 'Meghalaya', type: 'State', lat: 25.5788, lng: 91.8933 },
  { name: 'Mizoram', type: 'State', lat: 23.7271, lng: 92.7176 },
  { name: 'Nagaland', type: 'State', lat: 25.6751, lng: 94.1086 },
  { name: 'Odisha', type: 'State', lat: 20.2961, lng: 85.8245 },
  { name: 'Punjab', type: 'State', lat: 31.6340, lng: 74.8723 },
  { name: 'Rajasthan', type: 'State', lat: 26.9124, lng: 75.7873 },
  { name: 'Sikkim', type: 'State', lat: 27.3389, lng: 88.6065 },
  { name: 'Tamil Nadu', type: 'State', lat: 13.0827, lng: 80.2707 },
  { name: 'Telangana', type: 'State', lat: 17.3850, lng: 78.4867 },
  { name: 'Tripura', type: 'State', lat: 23.8315, lng: 91.2868 },
  { name: 'Uttar Pradesh', type: 'State', lat: 26.8467, lng: 80.9462 },
  { name: 'Uttarakhand', type: 'State', lat: 30.3165, lng: 78.0322 },
  { name: 'West Bengal', type: 'State', lat: 22.5726, lng: 88.3639 },
  // 8 Union Territories
  { name: 'Andaman and Nicobar Islands', type: 'Union Territory', lat: 11.6234, lng: 92.7265 },
  { name: 'Chandigarh', type: 'Union Territory', lat: 30.7333, lng: 76.7794 },
  { name: 'Dadra and Nagar Haveli and Daman and Diu', type: 'Union Territory', lat: 20.3974, lng: 72.8328 },
  { name: 'Delhi', type: 'Union Territory', lat: 28.6139, lng: 77.2090 },
  { name: 'Jammu and Kashmir', type: 'Union Territory', lat: 34.0837, lng: 74.7973 },
  { name: 'Ladakh', type: 'Union Territory', lat: 34.1526, lng: 77.5771 },
  { name: 'Lakshadweep', type: 'Union Territory', lat: 10.5667, lng: 72.6417 },
  { name: 'Puducherry', type: 'Union Territory', lat: 11.9416, lng: 79.8083 },
];

export function findStateCoordinates(stateName: string): IndianStateUT | undefined {
  const lower = stateName.trim().toLowerCase();
  return INDIAN_STATES_AND_UTS.find(
    (s) => s.name.toLowerCase() === lower || s.name.toLowerCase().includes(lower)
  );
}
