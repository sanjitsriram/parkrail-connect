import { Bike, Car, Zap, Truck, CarTaxiFront, type LucideIcon } from "lucide-react";

export type VehicleType = "bike" | "car" | "ev" | "auto" | "taxi" | "van";

export const VEHICLE_TYPES: { value: VehicleType; label: string; icon: LucideIcon }[] = [
  { value: "bike", label: "Bike", icon: Bike },
  { value: "car", label: "Car", icon: Car },
  { value: "ev", label: "EV", icon: Zap },
  { value: "auto", label: "Auto", icon: CarTaxiFront },
  { value: "taxi", label: "Taxi", icon: CarTaxiFront },
  { value: "van", label: "Van", icon: Truck },
];

export const vehicleLabel = (t: VehicleType) => VEHICLE_TYPES.find(v => v.value === t)?.label ?? t;
export const vehicleIcon = (t: VehicleType) => VEHICLE_TYPES.find(v => v.value === t)?.icon ?? Car;

export const SEED_LOCATION_ID = "11111111-1111-1111-1111-111111111111";

export const formatINR = (n: number | string) =>
  new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(Number(n));
