import zipfile
import struct
import zlib
import os

def create_png(width, height, color):
    # Minimal PNG creation
    # Signature
    png = b'\x89PNG\r\n\x1a\n'
    
    # IHDR
    ihdr = struct.pack('!I4sIIBBBBB', 13, b'IHDR', width, height, 8, 2, 0, 0, 0)
    ihdr += struct.pack('!I', zlib.crc32(ihdr[4:]))
    png += ihdr
    
    # IDAT
    # 8-bit truecolor (RGB)
    # Each row: filter byte (0) + 3 bytes per pixel
    raw_data = b''
    for _ in range(height):
        raw_data += b'\x00' + (struct.pack('BBB', *color) * width)
        
    compressed = zlib.compress(raw_data)
    idat = struct.pack('!I4s', len(compressed), b'IDAT') + compressed
    idat += struct.pack('!I', zlib.crc32(idat[4:]))
    png += idat
    
    # IEND
    iend = struct.pack('!I4s', 0, b'IEND')
    iend += struct.pack('!I', zlib.crc32(iend[4:]))
    png += iend
    
    return png

def main():
    with zipfile.ZipFile('test_pack.zip', 'w') as zf:
        # pack.mcmeta
        mcmeta = '{"pack": {"pack_format": 6, "description": "Test Resource Pack"}}'
        zf.writestr('pack.mcmeta', mcmeta)
        
        # Create directories and files
        # assets/minecraft/textures/block/
        
        # Red block (16x16)
        red_png = create_png(16, 16, (255, 0, 0))
        zf.writestr('assets/minecraft/textures/block/red_wool.png', red_png)
        
        # Green block (16x16)
        green_png = create_png(16, 16, (0, 255, 0))
        zf.writestr('assets/minecraft/textures/block/lime_wool.png', green_png)
        
        # Blue block (16x16)
        blue_png = create_png(16, 16, (0, 0, 255))
        zf.writestr('assets/minecraft/textures/block/blue_wool.png', blue_png)

    print("Created test_pack.zip")

if __name__ == '__main__':
    main()
