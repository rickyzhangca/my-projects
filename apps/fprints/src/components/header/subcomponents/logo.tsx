import fav from "/fav.svg";
import { Link } from "react-router";

import { logo } from "@/assets";

export const Logo = () => (
  <Link to="/" className="shrink-0">
    <img
      src={logo}
      alt="logo"
      width={229}
      height={44}
      className="hidden h-11 w-auto transition duration-75 active:translate-y-1 active:scale-95 sm:block"
    />
    <img
      src={fav}
      alt="logo"
      width={38}
      height={38}
      className="h-11 w-auto transition duration-75 active:translate-y-1 active:scale-95 sm:hidden"
    />
  </Link>
);
