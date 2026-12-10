import { LiveApp } from "@/LiveApp";
import { MockApp } from "@/MockApp";
import { isApiConfigured } from "@/lib/api";

function App() {
  return isApiConfigured() ? <LiveApp /> : <MockApp />;
}

export default App;
