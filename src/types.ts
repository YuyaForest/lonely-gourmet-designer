export interface GeocodeLocation {
  lat: number;
  lng: number;
}

export interface GeocodeViewport {
  northeast: GeocodeLocation;
  southwest: GeocodeLocation;
}

export interface GeocodeResponseData {
  source: "v4" | "v4beta" | "v3";
  formattedAddress: string;
  location: GeocodeLocation;
  viewport: GeocodeViewport | null;
  placeId?: string;
}

export interface PresetLocation {
  id: string;
  name: string;
  address: string;
  coordinates: GeocodeLocation;
  description: string;
  country: string;
  zoom: number;
}

export type QuizCategory = "Local cuisine" | "Art and culture" | "Local history";

export interface QuizQuestion {
  questionText: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface GroundingSource {
  uri: string;
  title: string;
}

export interface GourmetResult {
  shopName: string;
  address: string;
  section1: string;
  section2: string;
  section3: string;
  englishTranslation3: string;
}

export interface QuizData {
  questions: QuizQuestion[];
  groundingSources?: GroundingSource[];
}
