"use client";

import { useEffect, useRef, useState } from "react";

// Décor animé en continu (la comète de l'accueil, l'emblème en haut de
// « Rejoindre »…). Ses animations, et celles de ce qu'il contient, sont
// mises en pause dès qu'il sort de l'écran : sans cela, elles tourneraient
// indéfiniment, même quand on lit le bas de la page.
//
// Tant que le navigateur n'a pas encore mesuré la position du décor,
// aucune pause n'est appliquée : l'animation d'arrivée se joue dès
// l'ouverture de la page, sans attendre le JavaScript.
//
// L'apparence vient de « className » ; la mise en pause est faite par
// globals.css (classe « decor-anime »). Purement décoratif : caché aux
// lecteurs d'écran.
export default function DecorAnime({ className = "", children = null }) {
  const element = useRef(null);
  const [aLEcran, setALEcran] = useState(null);

  useEffect(() => {
    const cible = element.current;
    if (!cible) return;

    const observateur = new IntersectionObserver((entrees) => {
      setALEcran(entrees[entrees.length - 1].isIntersecting);
    });

    observateur.observe(cible);
    return () => observateur.disconnect();
  }, []);

  return (
    <div
      ref={element}
      className={`decor-anime ${className}`}
      data-ecran={aLEcran === null ? undefined : aLEcran}
      aria-hidden="true"
    >
      {children}
    </div>
  );
}
