# Fichas de los tres personajes. La carpeta de trabajo de cada uno lleva su id (…/watchman-y, …/lantern-x, …/fuel-z).
# Cuerpos: Microsoft Rocketbox (MIT, Copyright (c) 2020 Microsoft).
import os, numpy as np
A = np.radians
CHARS = {
    # brazos de la pose de escultura, cierre de la mano izquierda, objetos de la mano, columnas de tela (ángulos, alturas,
    # hueso del que cuelgan) y huesos de las variantes (escala 0 = pieza oculta, sin otra llamada de dibujo)
    'watchman-y': dict(arm=17, left=1.0, props=['Oar'], cols=dict(ang=np.linspace(0, 2 * np.pi, 10, endpoint=False), z=(.93, .665, .40), wrap=True, bone='Bip01 Pelvis', arms=False),
                       vars=dict(VarA='Bip01 Head', VarB='Bip01 Head'), tint=(.79, .485, .115), gain=1.25, double=True),
    'lantern-x': dict(arm=31, left=.92, props=['Lantern', 'Oar'], cols=dict(ang=A(np.linspace(66, 294, 9)), z=(1.20, .80, .36), wrap=False, bone='Bip01 Spine2', arms=True, back=.95, most=.36),
                      vars=dict(VarA='Bip01 Head', VarB='Bip01 Head'), tint=(.044, .106, .122), gain=4.4, double=False),
    'fuel-z': dict(arm=24, left=.42, props=['Can'], cols=dict(ang=A(np.array([-72, -36, 0, 36, 72])), z=(.90, .69, .47), wrap=False, bone='Bip01 Pelvis', arms=False),
                   vars=dict(VarA='Bip01 Head', VarB='Bip01 Head'), tint=(.255, .130, .064), gain=2.2, double=True),
}
def cfg(work): return CHARS[os.path.basename(os.path.normpath(work))]
