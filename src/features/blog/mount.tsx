import { render } from "preact";
import { BlogScreen } from "./BlogScreen";
import type { BlogHostBridge } from "./types";

export function mountBlog(container: HTMLElement, host: BlogHostBridge): () => void {
  render(<BlogScreen host={host} />, container);
  return () => render(null, container);
}
