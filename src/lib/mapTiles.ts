import L from "leaflet";
import "leaflet/dist/leaflet.css";

export { L as leaflet };
export type MapStyle = "satellite" | "streetZh" | "streetEn";

class MapTileLayer extends L.TileLayer {
  private pending = new WeakMap<HTMLElement, () => void>();

  constructor(private template: string, private hosts: string[], opacity = 1) {
    super(template, { maxZoom: 18, opacity });
    this.on("tileunload", ({ tile }: L.TileEvent) => this.pending.get(tile)?.());
  }

  protected createTile(coords: L.Coords, done: L.DoneCallback) {
    const tile = document.createElement("img");
    tile.alt = "";
    const start = Math.abs(coords.x + coords.y) % this.hosts.length;
    let attempt = 0;
    let timer: number;
    const clean = () => {
      window.clearTimeout(timer);
      tile.onload = tile.onerror = null;
      this.pending.delete(tile);
    };
    const nextHost = () => {
      window.clearTimeout(timer);
      if (attempt === this.hosts.length) {
        clean();
        done(new Error("Map tile unavailable"), tile);
        return;
      }
      const s = this.hosts[(start + attempt) % this.hosts.length];
      attempt++;
      tile.src = L.Util.template(this.template, { x: coords.x, y: coords.y, z: coords.z, s });
      timer = window.setTimeout(nextHost, attempt === this.hosts.length ? 12000 : 4500);
    };
    tile.onload = () => {
      clean();
      done(undefined, tile);
    };
    tile.onerror = nextHost;
    this.pending.set(tile, clean);
    nextHost();
    return tile;
  }
}

export function mapLayers(style: MapStyle) {
  if (style === "satellite") {
    const url = "https://webst0{s}.is.autonavi.com/appmaptile?x={x}&y={y}&z={z}&style=";
    const hosts = ["1", "2", "3"];
    return [new MapTileLayer(url + "6", hosts), new MapTileLayer(url + "8", hosts, 0.92)];
  }
  const options = style === "streetZh" ? "lang=zh_cn&scale=2" : "lang=en&scale=1";
  return [new MapTileLayer(
    `https://webrd0{s}.is.autonavi.com/appmaptile?${options}&size=1&style=8&x={x}&y={y}&z={z}`,
    ["1", "2", "3", "4"],
  )];
}
