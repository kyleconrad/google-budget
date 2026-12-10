import { useEffect } from "react";

import { LiveApp } from "@/LiveApp";
import { MockApp } from "@/MockApp";
import { isApiConfigured } from "@/lib/api";

const titleDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  day: "numeric",
  year: "numeric",
});

function App() {
  useEffect(() => {
    document.title = `Budget - ${titleDateFormatter.format(new Date())}`;
  }, []);

  return isApiConfigured() ? <LiveApp /> : <MockApp />;
}

export default App;
