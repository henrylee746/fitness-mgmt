import { Homepage } from "./Homepage";
import { isDemoMode } from "@/lib/demo";

export default function Home() {
  return (
    <div className="flex w-full flex-col">
      <Homepage demoMode={isDemoMode()} />
    </div>
  );
}
