from pathlib import Path
import sys
root=Path(SPECPATH)
kit=root.parent/'dist'
prefix=Path(sys.prefix)
lib=prefix/'Library/bin'
names=['ipopt-3','dmumps','libblas','libcblas','liblapack','mkl_rt.3','mkl_core.3','mkl_sequential.3']
for arch in ('def','mc3','avx2','avx512','avx10'):
    names.extend(['mkl_'+arch+'.3','mkl_vml_'+arch+'.3'])
names.append('mkl_vml_cmpt.3')
bins=[(str(lib/(n+'.dll')),'.') for n in names]
bins.extend((str(prefix/(n+'.dll')),'.') for n in ('msvcp140','vcruntime140','vcruntime140_1'))
a=Analysis([str(root/'desktop.py')],pathex=[str(root.parent)],
    binaries=bins,datas=[(str(kit/'BasinLoc.html'),'.')],
    excludes=['scipy','pandas','pytest','matplotlib','IPython','tkinter','setuptools','sklearn','sympy','numba','numpy.testing'])
# Limit dynamically loaded dispatch libraries to the sequential backend and CPU kernels.
a.datas=[d for d in a.datas if not d[0].lower().endswith('.dll')]
a.binaries=[d for d in a.binaries if not Path(d[0]).name.lower().startswith('mkl_') or Path(d[0]).stem in names]
pyz=PYZ(a.pure)
exe=EXE(pyz,a.scripts,a.binaries,a.datas,[],name='BasinLoc',console=False,upx=False,icon=str(root/'BasinLoc.ico'))
