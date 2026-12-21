/**
 * Centralized multi-city geographic dataset for India.
 * Coordinates represent approximate public neighbourhood centroids derived from
 * OpenStreetMap (© OpenStreetMap contributors, ODbL) public geographic data.
 */

export interface LocalityDefinition {
  id: string;
  name: string;
  aliases?: string[];
  lat: number;
  lng: number;
  districts?: string[];
}

export interface CityDefinition {
  id: string;
  name: string;
  state: string;
  aliases: string[];
  center: { lat: number; lng: number };
  bounds: [[number, number], [number, number]];
  defaultZoom: number;
  localities: LocalityDefinition[];
}

export const CITIES: readonly CityDefinition[] = [
  {
    id: 'pune',
    name: 'Pune',
    state: 'Maharashtra',
    aliases: ['Poona'],
    center: { lat: 18.5204, lng: 73.8567 },
    bounds: [[18.40, 73.70], [18.65, 74.00]],
    defaultZoom: 12,
    localities: [
      { id: 'pune-baner', name: 'Baner', lat: 18.5590, lng: 73.7868, districts: ['Balewadi High Street'] },
      { id: 'pune-balewadi', name: 'Balewadi', lat: 18.5760, lng: 73.7798, districts: ['Balewadi Stadium'] },
      { id: 'pune-bavdhan', name: 'Bavdhan', lat: 18.5135, lng: 73.7784 },
      { id: 'pune-wakad', name: 'Wakad', lat: 18.5987, lng: 73.7688 },
      { id: 'pune-hinjawadi', name: 'Hinjawadi', aliases: ['Hinjewadi'], lat: 18.5913, lng: 73.7389, districts: ['Rajiv Gandhi Infotech Park'] },
      { id: 'pune-kharadi', name: 'Kharadi', lat: 18.5515, lng: 73.9348, districts: ['EON IT Park', 'World Trade Center Pune'] },
      { id: 'pune-viman-nagar', name: 'Viman Nagar', lat: 18.5679, lng: 73.9143, districts: ['Pune Airport', 'Phoenix Marketcity'] },
      { id: 'pune-kothrud', name: 'Kothrud', lat: 18.5074, lng: 73.8077, districts: ['MIT-WPU'] },
      { id: 'pune-aundh', name: 'Aundh', lat: 18.5580, lng: 73.8075 },
      { id: 'pune-koregaon-park', name: 'Koregaon Park', aliases: ['KP'], lat: 18.5362, lng: 73.8940 },
      { id: 'pune-shivajinagar', name: 'Shivajinagar', lat: 18.5308, lng: 73.8475, districts: ['COEP', 'Fergusson College'] },
      { id: 'pune-magarpatta', name: 'Magarpatta', aliases: ['Hadapsar'], lat: 18.5158, lng: 73.9272, districts: ['Cybercity Magarpatta'] },
      { id: 'pune-kalyani-nagar', name: 'Kalyani Nagar', lat: 18.5463, lng: 73.9033 },
      { id: 'pune-pashan', name: 'Pashan', lat: 18.5416, lng: 73.7924 },
      { id: 'pune-karve-nagar', name: 'Karve Nagar', lat: 18.4910, lng: 73.8165 },
      { id: 'pune-deccan', name: 'Deccan Gymkhana', aliases: ['Deccan'], lat: 18.5158, lng: 73.8414 },
      { id: 'pune-yerwada', name: 'Yerwada', lat: 18.5529, lng: 73.8797, districts: ['Commercezone'] },
      { id: 'pune-pimple-saudagar', name: 'Pimple Saudagar', lat: 18.5980, lng: 73.8002 },
      { id: 'pune-senapati-bapat', name: 'SB Road', aliases: ['Senapati Bapat Road'], lat: 18.5322, lng: 73.8295 },
      { id: 'pune-warje', name: 'Warje', lat: 18.4865, lng: 73.7968 },
    ],
  },
  {
    id: 'bengaluru',
    name: 'Bengaluru',
    state: 'Karnataka',
    aliases: ['Bangalore', 'Banglore', 'BLR'],
    center: { lat: 12.9716, lng: 77.5946 },
    bounds: [[12.80, 77.45], [13.15, 77.78]],
    defaultZoom: 12,
    localities: [
      { id: 'blr-koramangala', name: 'Koramangala', lat: 12.9352, lng: 77.6245 },
      { id: 'blr-indiranagar', name: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
      { id: 'blr-hsr-layout', name: 'HSR Layout', aliases: ['HSR'], lat: 12.9121, lng: 77.6446 },
      { id: 'blr-whitefield', name: 'Whitefield', lat: 12.9698, lng: 77.7500, districts: ['ITPL'] },
      { id: 'blr-bellandur', name: 'Bellandur', lat: 12.9260, lng: 77.6762, districts: ['Ecospace', 'Embassy TechVillage'] },
      { id: 'blr-marathahalli', name: 'Marathahalli', lat: 12.9591, lng: 77.6974 },
      { id: 'blr-btm-layout', name: 'BTM Layout', aliases: ['BTM'], lat: 12.9166, lng: 77.6101 },
      { id: 'blr-jayanagar', name: 'Jayanagar', lat: 12.9308, lng: 77.5838 },
      { id: 'blr-jp-nagar', name: 'JP Nagar', lat: 12.9063, lng: 77.5857 },
      { id: 'blr-electronic-city', name: 'Electronic City', aliases: ['E-City'], lat: 12.8452, lng: 77.6602 },
      { id: 'blr-sarjapur-road', name: 'Sarjapur Road', lat: 12.9102, lng: 77.6844 },
      { id: 'blr-hebbal', name: 'Hebbal', lat: 13.0354, lng: 77.5988, districts: ['Manyata Tech Park'] },
      { id: 'blr-yelahanka', name: 'Yelahanka', lat: 13.1007, lng: 77.5963 },
      { id: 'blr-malleshwaram', name: 'Malleshwaram', aliases: ['Malleswaram'], lat: 13.0068, lng: 77.5696, districts: ['IISc'] },
      { id: 'blr-rajajinagar', name: 'Rajajinagar', lat: 12.9982, lng: 77.5530 },
      { id: 'blr-banashankari', name: 'Banashankari', lat: 12.9255, lng: 77.5468 },
      { id: 'blr-domlur', name: 'Domlur', lat: 12.9610, lng: 77.6387, districts: ['EGL'] },
      { id: 'blr-mg-road', name: 'MG Road', aliases: ['CBD', 'Ashok Nagar'], lat: 12.9756, lng: 77.6066 },
      { id: 'blr-brookefield', name: 'Brookefield', lat: 12.9660, lng: 77.7170 },
      { id: 'blr-kalyan-nagar', name: 'Kalyan Nagar', lat: 13.0280, lng: 77.6400 },
    ],
  },
  {
    id: 'hyderabad',
    name: 'Hyderabad',
    state: 'Telangana',
    aliases: ['Hyd'],
    center: { lat: 17.3850, lng: 78.4867 },
    bounds: [[17.28, 78.30], [17.55, 78.60]],
    defaultZoom: 12,
    localities: [
      { id: 'hyd-gachibowli', name: 'Gachibowli', lat: 17.4401, lng: 78.3489, districts: ['Financial District', 'DLF Cyber City'] },
      { id: 'hyd-hitech-city', name: 'HITEC City', aliases: ['Hitech City', 'Cyberabad'], lat: 17.4435, lng: 78.3772, districts: ['Mindspace'] },
      { id: 'hyd-madhapur', name: 'Madhapur', lat: 17.4483, lng: 78.3915 },
      { id: 'hyd-kondapur', name: 'Kondapur', lat: 17.4622, lng: 78.3568 },
      { id: 'hyd-jubilee-hills', name: 'Jubilee Hills', lat: 17.4326, lng: 78.4071 },
      { id: 'hyd-banjara-hills', name: 'Banjara Hills', lat: 17.4156, lng: 78.4347 },
      { id: 'hyd-kukatpally', name: 'Kukatpally', aliases: ['KPHB'], lat: 17.4948, lng: 78.3996 },
      { id: 'hyd-miyapur', name: 'Miyapur', lat: 17.4968, lng: 78.3614 },
      { id: 'hyd-begumpet', name: 'Begumpet', lat: 17.4447, lng: 78.4664 },
      { id: 'hyd-somajiguda', name: 'Somajiguda', lat: 17.4239, lng: 78.4584 },
      { id: 'hyd-ameerpet', name: 'Ameerpet', lat: 17.4375, lng: 78.4482 },
      { id: 'hyd-manikonda', name: 'Manikonda', lat: 17.4050, lng: 78.3870 },
      { id: 'hyd-kokapet', name: 'Kokapet', lat: 17.3924, lng: 78.3340 },
      { id: 'hyd-nanakramguda', name: 'Nanakramguda', lat: 17.4167, lng: 78.3422 },
      { id: 'hyd-secunderabad', name: 'Secunderabad', lat: 17.4399, lng: 78.4983 },
      { id: 'hyd-uppal', name: 'Uppal', lat: 17.4058, lng: 78.5591 },
      { id: 'hyd-himayatnagar', name: 'Himayatnagar', lat: 17.4024, lng: 78.4832 },
      { id: 'hyd-tarnaka', name: 'Tarnaka', lat: 17.4280, lng: 78.5320 },
      { id: 'hyd-chandanagar', name: 'Chandanagar', lat: 17.4930, lng: 78.3270 },
      { id: 'hyd-tolichowki', name: 'Tolichowki', lat: 17.3995, lng: 78.4145 },
    ],
  },
  {
    id: 'noida',
    name: 'Noida',
    state: 'Uttar Pradesh',
    aliases: ['Greater Noida West', 'Noida NCR'],
    center: { lat: 28.5355, lng: 77.3910 },
    bounds: [[28.45, 77.28], [28.65, 77.48]],
    defaultZoom: 12,
    localities: [
      { id: 'noi-sec-15', name: 'Sector 15', lat: 28.5844, lng: 77.3114 },
      { id: 'noi-sec-18', name: 'Sector 18', lat: 28.5708, lng: 77.3261, districts: ['Atta Market'] },
      { id: 'noi-sec-62', name: 'Sector 62', lat: 28.6279, lng: 77.3649, districts: ['Noida Electronic City'] },
      { id: 'noi-sec-63', name: 'Sector 63', lat: 28.6270, lng: 77.3812 },
      { id: 'noi-sec-16', name: 'Sector 16', lat: 28.5786, lng: 77.3175, districts: ['Film City'] },
      { id: 'noi-sec-50', name: 'Sector 50', lat: 28.5724, lng: 77.3662 },
      { id: 'noi-sec-75', name: 'Sector 75', lat: 28.5740, lng: 77.3880 },
      { id: 'noi-sec-76', name: 'Sector 76', lat: 28.5675, lng: 77.3845 },
      { id: 'noi-sec-78', name: 'Sector 78', lat: 28.5642, lng: 77.3912 },
      { id: 'noi-sec-125', name: 'Sector 125', lat: 28.5444, lng: 77.3333, districts: ['Amity University'] },
      { id: 'noi-sec-126', name: 'Sector 126', lat: 28.5390, lng: 77.3430 },
      { id: 'noi-sec-137', name: 'Sector 137', lat: 28.5082, lng: 77.4098, districts: ['Advant Navis'] },
      { id: 'noi-sec-142', name: 'Sector 142', lat: 28.5005, lng: 77.4165 },
      { id: 'noi-sec-44', name: 'Sector 44', lat: 28.5542, lng: 77.3412 },
      { id: 'noi-sec-37', name: 'Sector 37', lat: 28.5645, lng: 77.3396, districts: ['Botanical Garden'] },
      { id: 'noi-sec-52', name: 'Sector 52', lat: 28.5878, lng: 77.3612 },
      { id: 'noi-sec-120', name: 'Sector 120', lat: 28.5905, lng: 77.3968 },
      { id: 'noi-sec-168', name: 'Sector 168', lat: 28.4932, lng: 77.4074 },
    ],
  },
  {
    id: 'mumbai',
    name: 'Mumbai',
    state: 'Maharashtra',
    aliases: ['Bombay', 'BOM'],
    center: { lat: 19.0760, lng: 72.8777 },
    bounds: [[18.89, 72.77], [19.28, 72.99]],
    defaultZoom: 12,
    localities: [
      { id: 'mum-bandra-west', name: 'Bandra West', aliases: ['Bandra'], lat: 19.0596, lng: 72.8295 },
      { id: 'mum-andheri-west', name: 'Andheri West', aliases: ['Andheri'], lat: 19.1363, lng: 72.8277 },
      { id: 'mum-andheri-east', name: 'Andheri East', lat: 19.1136, lng: 72.8697, districts: ['SEEPZ', 'Chakala'] },
      { id: 'mum-powai', name: 'Powai', lat: 19.1176, lng: 72.9060, districts: ['IIT Bombay', 'Hiranandani Gardens'] },
      { id: 'mum-lower-parel', name: 'Lower Parel', lat: 18.9977, lng: 72.8376 },
      { id: 'mum-bkc', name: 'Bandra Kurla Complex', aliases: ['BKC'], lat: 19.0653, lng: 72.8682 },
      { id: 'mum-dadar', name: 'Dadar', lat: 19.0178, lng: 72.8478 },
      { id: 'mum-worli', name: 'Worli', lat: 19.0176, lng: 72.8162 },
      { id: 'mum-juhu', name: 'Juhu', lat: 19.1075, lng: 72.8263 },
      { id: 'mum-goregaon-east', name: 'Goregaon East', aliases: ['Goregaon'], lat: 19.1663, lng: 72.8526, districts: ['NESCO'] },
      { id: 'mum-malad-west', name: 'Malad West', aliases: ['Malad'], lat: 19.1874, lng: 72.8484, districts: ['Mindspace Malad'] },
      { id: 'mum-kandivali', name: 'Kandivali', lat: 19.2041, lng: 72.8517 },
      { id: 'mum-borivali', name: 'Borivali', lat: 19.2307, lng: 72.8567 },
      { id: 'mum-chembur', name: 'Chembur', lat: 19.0522, lng: 72.9005 },
      { id: 'mum-ghatkopar', name: 'Ghatkopar', lat: 19.0860, lng: 72.9090 },
      { id: 'mum-mulund', name: 'Mulund', lat: 19.1726, lng: 72.9425 },
      { id: 'mum-santacruz', name: 'Santacruz', lat: 19.0843, lng: 72.8360 },
      { id: 'mum-vile-parle', name: 'Vile Parle', lat: 19.0990, lng: 72.8440 },
      { id: 'mum-wadala', name: 'Wadala', lat: 19.0149, lng: 72.8631 },
      { id: 'mum-colaba', name: 'Colaba', lat: 18.9067, lng: 72.8147 },
    ],
  },
  {
    id: 'gurugram',
    name: 'Gurugram',
    state: 'Haryana',
    aliases: ['Gurgaon', 'GGN'],
    center: { lat: 28.4595, lng: 77.0266 },
    bounds: [[28.38, 76.95], [28.53, 77.12]],
    defaultZoom: 12,
    localities: [
      { id: 'ggn-cyber-city', name: 'DLF Cyber City', aliases: ['Cyber Hub', 'DLF Phase 2'], lat: 28.4950, lng: 77.0895 },
      { id: 'ggn-dlf-phase-1', name: 'DLF Phase 1', lat: 28.4748, lng: 77.0985 },
      { id: 'ggn-dlf-phase-3', name: 'DLF Phase 3', lat: 28.4926, lng: 77.0970 },
      { id: 'ggn-dlf-phase-4', name: 'DLF Phase 4', lat: 28.4685, lng: 77.0840 },
      { id: 'ggn-dlf-phase-5', name: 'DLF Phase 5', lat: 28.4480, lng: 77.0990 },
      { id: 'ggn-golf-course-road', name: 'Golf Course Road', lat: 28.4530, lng: 77.0975 },
      { id: 'ggn-sohna-road', name: 'Sohna Road', lat: 28.4140, lng: 77.0410 },
      { id: 'ggn-udyog-vihar', name: 'Udyog Vihar', lat: 28.5015, lng: 77.0815 },
      { id: 'ggn-sushant-lok', name: 'Sushant Lok', lat: 28.4638, lng: 77.0725 },
      { id: 'ggn-mg-road', name: 'MG Road Gurugram', lat: 28.4795, lng: 77.0792 },
      { id: 'ggn-sector-14', name: 'Sector 14', lat: 28.4730, lng: 77.0422 },
      { id: 'ggn-sector-29', name: 'Sector 29', lat: 28.4681, lng: 77.0630 },
      { id: 'ggn-sector-43', name: 'Sector 43', lat: 28.4532, lng: 77.0790 },
      { id: 'ggn-sector-45', name: 'Sector 45', lat: 28.4465, lng: 77.0650 },
      { id: 'ggn-sector-49', name: 'Sector 49', lat: 28.4125, lng: 77.0505 },
      { id: 'ggn-sector-56', name: 'Sector 56', lat: 28.4250, lng: 77.0982 },
      { id: 'ggn-palam-vihar', name: 'Palam Vihar', lat: 28.5078, lng: 77.0322 },
      { id: 'ggn-south-city-1', name: 'South City 1', lat: 28.4605, lng: 77.0575 },
    ],
  },
  {
    id: 'chennai',
    name: 'Chennai',
    state: 'Tamil Nadu',
    aliases: ['Madras', 'MAA'],
    center: { lat: 13.0827, lng: 80.2707 },
    bounds: [[12.88, 80.15], [13.18, 80.32]],
    defaultZoom: 12,
    localities: [
      { id: 'chn-adyar', name: 'Adyar', lat: 13.0012, lng: 80.2565, districts: ['IIT Madras'] },
      { id: 'chn-velachery', name: 'Velachery', lat: 12.9815, lng: 80.2180 },
      { id: 'chn-thoraipakkam', name: 'Thoraipakkam', aliases: ['OMR'], lat: 12.9388, lng: 80.2372 },
      { id: 'chn-sholinganallur', name: 'Sholinganallur', lat: 12.9010, lng: 80.2279, districts: ['ELCOT SEZ'] },
      { id: 'chn-taramani', name: 'Taramani', lat: 12.9863, lng: 80.2433, districts: ['TIDEL Park'] },
      { id: 'chn-thiruvanmiyur', name: 'Thiruvanmiyur', lat: 12.9830, lng: 80.2594 },
      { id: 'chn-besant-nagar', name: 'Besant Nagar', lat: 13.0003, lng: 80.2667 },
      { id: 'chn-guindy', name: 'Guindy', lat: 13.0067, lng: 80.2206, districts: ['Anna University'] },
      { id: 'chn-anna-nagar', name: 'Anna Nagar', lat: 13.0850, lng: 80.2101 },
      { id: 'chn-t-nagar', name: 'T. Nagar', aliases: ['T Nagar'], lat: 13.0418, lng: 80.2341 },
      { id: 'chn-nungambakkam', name: 'Nungambakkam', lat: 13.0569, lng: 80.2425 },
      { id: 'chn-alwarpet', name: 'Alwarpet', lat: 13.0335, lng: 80.2535 },
      { id: 'chn-mylapore', name: 'Mylapore', lat: 13.0368, lng: 80.2676 },
      { id: 'chn-porur', name: 'Porur', lat: 13.0382, lng: 80.1565, districts: ['DLF IT Park Chennai'] },
      { id: 'chn-vadapalani', name: 'Vadapalani', lat: 13.0500, lng: 80.2121 },
      { id: 'chn-perungudi', name: 'Perungudi', lat: 12.9654, lng: 80.2461 },
      { id: 'chn-egmore', name: 'Egmore', lat: 13.0732, lng: 80.2609 },
      { id: 'chn-kilpauk', name: 'Kilpauk', lat: 13.0835, lng: 80.2412 },
    ],
  },
  {
    id: 'delhi',
    name: 'Delhi',
    state: 'Delhi NCR',
    aliases: ['New Delhi', 'DEL'],
    center: { lat: 28.6139, lng: 77.2090 },
    bounds: [[28.48, 77.05], [28.78, 77.33]],
    defaultZoom: 12,
    localities: [
      { id: 'del-hauz-khas', name: 'Hauz Khas', lat: 28.5494, lng: 77.2001 },
      { id: 'del-malviya-nagar', name: 'Malviya Nagar', lat: 28.5335, lng: 77.2111 },
      { id: 'del-saket', name: 'Saket', lat: 28.5245, lng: 77.2066 },
      { id: 'del-lajpat-nagar', name: 'Lajpat Nagar', lat: 28.5677, lng: 77.2433 },
      { id: 'del-greater-kailash', name: 'Greater Kailash', aliases: ['GK1', 'GK2'], lat: 28.5482, lng: 77.2385 },
      { id: 'del-green-park', name: 'Green Park', lat: 28.5597, lng: 77.2068 },
      { id: 'del-karol-bagh', name: 'Karol Bagh', lat: 28.6519, lng: 77.1909 },
      { id: 'del-rajouri-garden', name: 'Rajouri Garden', lat: 28.6415, lng: 77.1209 },
      { id: 'del-north-campus', name: 'North Campus', aliases: ['Kamla Nagar', 'Hudson Lane'], lat: 28.6889, lng: 77.2099, districts: ['Delhi University'] },
      { id: 'del-mukherjee-nagar', name: 'Mukherjee Nagar', lat: 28.7062, lng: 77.2143 },
      { id: 'del-mayur-vihar', name: 'Mayur Vihar', lat: 28.6048, lng: 77.2940 },
      { id: 'del-laxmi-nagar', name: 'Laxmi Nagar', lat: 28.6304, lng: 77.2773 },
      { id: 'del-dwarka', name: 'Dwarka', lat: 28.5921, lng: 77.0460 },
      { id: 'del-vasant-kunj', name: 'Vasant Kunj', lat: 28.5293, lng: 77.1525 },
      { id: 'del-kalkaji', name: 'Kalkaji', lat: 28.5416, lng: 77.2584 },
      { id: 'del-nehru-place', name: 'Nehru Place', lat: 28.5491, lng: 77.2533 },
      { id: 'del-connaught-place', name: 'Connaught Place', aliases: ['CP'], lat: 28.6315, lng: 77.2167 },
      { id: 'del-rohini', name: 'Rohini', lat: 28.7383, lng: 77.0822 },
    ],
  },
  {
    id: 'ahmedabad',
    name: 'Ahmedabad',
    state: 'Gujarat',
    aliases: ['Amdavad', 'AMD'],
    center: { lat: 23.0225, lng: 72.5714 },
    bounds: [[22.95, 72.45], [23.13, 72.68]],
    defaultZoom: 12,
    localities: [
      { id: 'amd-navrangpura', name: 'Navrangpura', lat: 23.0365, lng: 72.5611 },
      { id: 'amd-vastrapur', name: 'Vastrapur', lat: 23.0350, lng: 72.5293, districts: ['IIM Ahmedabad'] },
      { id: 'amd-satellite', name: 'Satellite', lat: 23.0262, lng: 72.5240 },
      { id: 'amd-prahlad-nagar', name: 'Prahlad Nagar', lat: 23.0120, lng: 72.5105 },
      { id: 'amd-bodakdev', name: 'Bodakdev', lat: 23.0385, lng: 72.5072 },
      { id: 'amd-thaltej', name: 'Thaltej', lat: 23.0497, lng: 72.5015 },
      { id: 'amd-sg-highway', name: 'SG Highway', lat: 23.0420, lng: 72.5075 },
      { id: 'amd-bopal', name: 'Bopal', lat: 23.0338, lng: 72.4634 },
      { id: 'amd-cg-road', name: 'CG Road', lat: 23.0285, lng: 72.5592 },
      { id: 'amd-paldi', name: 'Paldi', lat: 23.0125, lng: 72.5595 },
      { id: 'amd-maninagar', name: 'Maninagar', lat: 22.9962, lng: 72.6020 },
      { id: 'amd-chandkheda', name: 'Chandkheda', lat: 23.1095, lng: 72.5835 },
      { id: 'amd-gota', name: 'Gota', lat: 23.0990, lng: 72.5415 },
      { id: 'amd-memnagar', name: 'Memnagar', lat: 23.0485, lng: 72.5365 },
      { id: 'amd-ambawadi', name: 'Ambawadi', lat: 23.0205, lng: 72.5448 },
      { id: 'amd-science-city', name: 'Science City', lat: 23.0760, lng: 72.4952 },
    ],
  },
  {
    id: 'surat',
    name: 'Surat',
    state: 'Gujarat',
    aliases: ['STV'],
    center: { lat: 21.1702, lng: 72.8311 },
    bounds: [[21.10, 72.73], [21.25, 72.90]],
    defaultZoom: 12,
    localities: [
      { id: 'stv-vesu', name: 'Vesu', lat: 21.1418, lng: 72.7709 },
      { id: 'stv-adajan', name: 'Adajan', lat: 21.1959, lng: 72.7933 },
      { id: 'stv-piplod', name: 'Piplod', lat: 21.1578, lng: 72.7782, districts: ['SVNIT'] },
      { id: 'stv-athwa', name: 'Athwa', lat: 21.1812, lng: 72.8094 },
      { id: 'stv-ghod-dod-road', name: 'Ghod Dod Road', lat: 21.1765, lng: 72.8045 },
      { id: 'stv-pal', name: 'Pal', lat: 21.1922, lng: 72.7760 },
      { id: 'stv-city-light', name: 'City Light', lat: 21.1635, lng: 72.7930 },
      { id: 'stv-althan', name: 'Althan', lat: 21.1495, lng: 72.8050 },
      { id: 'stv-katargam', name: 'Katargam', lat: 21.2248, lng: 72.8300 },
      { id: 'stv-varachha', name: 'Varachha', lat: 21.2135, lng: 72.8630 },
      { id: 'stv-dumas-road', name: 'Dumas Road', lat: 21.1390, lng: 72.7520 },
      { id: 'stv-bhatar', name: 'Bhatar', lat: 21.1650, lng: 72.8115 },
      { id: 'stv-nanpura', name: 'Nanpura', lat: 21.1875, lng: 72.8152 },
      { id: 'stv-rander', name: 'Rander', lat: 21.2195, lng: 72.7918 },
      { id: 'stv-udhna', name: 'Udhna', lat: 21.1685, lng: 72.8485 },
      { id: 'stv-majura-gate', name: 'Majura Gate', lat: 21.1802, lng: 72.8235 },
    ],
  },
] as const;

export const SUPPORTED_CITY_NAMES = CITIES.map((c) => c.name);

export function resolveCity(input?: string | null): CityDefinition | undefined {
  if (!input) return undefined;
  const norm = input.trim().toLowerCase();
  if (!norm) return undefined;
  return CITIES.find(
    (c) =>
      c.id === norm ||
      c.name.toLowerCase() === norm ||
      c.aliases.some((a) => a.toLowerCase() === norm)
  );
}

export function resolveLocality(
  cityInput: string | undefined | null,
  localityInput: string | undefined | null
): LocalityDefinition | undefined {
  const city = resolveCity(cityInput);
  if (!city || !localityInput) return undefined;
  const norm = localityInput.trim().toLowerCase();
  return city.localities.find(
    (l) =>
      l.id === norm ||
      l.name.toLowerCase() === norm ||
      l.aliases?.some((a) => a.toLowerCase() === norm)
  );
}

