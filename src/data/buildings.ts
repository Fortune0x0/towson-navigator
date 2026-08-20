import { Building } from "../types/building";

export const buildings: Building[] = [
  {
    id: "cook-library",
    name: "Albert S. Cook Library",
    abbreviation: "CK",
    description:
      "Towson University's main library, with study spaces, computers, research services, and academic resources.",
    coordinate: [-76.6083, 39.3942],
    categories: ["Library", "Study"],
    accessible: true,
  },
  {
    id: "university-union",
    name: "University Union",
    abbreviation: "UU",
    description:
      "A central campus building containing dining, student organizations, meeting spaces, and student services.",
    coordinate: [-76.6108, 39.3951],
    categories: ["Dining", "Student Services"],
    accessible: true,
  },
  {
    id: "stephens-hall",
    name: "Stephens Hall",
    abbreviation: "ST",
    description:
      "A historic academic building that houses Towson University's College of Business and Economics and Stephens Hall Theatre.",
    coordinate: [-76.6067, 39.3917],
    categories: ["Academic", "Theatre"],
    accessible: true,
  },
  {
    id: "science-complex",
    name: "Science Complex",
    abbreviation: "SC",
    description:
      "Towson University's largest academic building, containing classrooms, teaching laboratories, research laboratories, and collaborative spaces.",
    coordinate: [-76.6057, 39.3905],
    categories: ["Academic", "Science"],
    accessible: true,
  },
  {
    id: "west-village-commons",
    name: "West Village Commons",
    abbreviation: "WVC",
    description:
      "A gathering place in West Village containing dining, student services, meeting spaces, and event facilities.",
    coordinate: [-76.6161, 39.3966],
    categories: ["Dining", "Student Services"],
    accessible: true,
  },
];