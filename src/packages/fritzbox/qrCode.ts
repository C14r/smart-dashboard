interface QrVersionSpecification {
    version: number;
    size: number;
    totalDataCodewords: number;
    errorCorrectionPerBlock: number;
    blockCount: number;
    alignmentCenters: number[];
}

// ISO/IEC 18004 QR Code Model 2, Error Correction Level L (Versions 1..7)
const QR_VERSIONS_LEVEL_L: readonly QrVersionSpecification[] = [
    {
        version: 1,
        size: 21,
        totalDataCodewords: 19,
        errorCorrectionPerBlock: 7,
        blockCount: 1,
        alignmentCenters: [],
    },
    {
        version: 2,
        size: 25,
        totalDataCodewords: 34,
        errorCorrectionPerBlock: 10,
        blockCount: 1,
        alignmentCenters: [6, 18],
    },
    {
        version: 3,
        size: 29,
        totalDataCodewords: 55,
        errorCorrectionPerBlock: 15,
        blockCount: 1,
        alignmentCenters: [6, 22],
    },
    {
        version: 4,
        size: 33,
        totalDataCodewords: 80,
        errorCorrectionPerBlock: 20,
        blockCount: 1,
        alignmentCenters: [6, 26],
    },
    {
        version: 5,
        size: 37,
        totalDataCodewords: 108,
        errorCorrectionPerBlock: 26,
        blockCount: 1,
        alignmentCenters: [6, 30],
    },
    {
        version: 6,
        size: 41,
        totalDataCodewords: 136,
        errorCorrectionPerBlock: 18,
        blockCount: 2,
        alignmentCenters: [6, 34],
    },
    {
        version: 7,
        size: 45,
        totalDataCodewords: 156,
        errorCorrectionPerBlock: 20,
        blockCount: 2,
        alignmentCenters: [6, 22, 38],
    },
];

const GF_EXPONENT = new Uint8Array(512);
const GF_LOG = new Uint8Array(256);

(() => {
    let value = 1;
    for (let index = 0; index < 255; index += 1) {
        GF_EXPONENT[index] = value;
        GF_LOG[value] = index;
        value <<= 1;
        if (value & 0x100) {
            value ^= 0x11d;
        }
    }
    for (let index = 255; index < 512; index += 1) {
        GF_EXPONENT[index] = GF_EXPONENT[index - 255];
    }
})();

function gfMultiply(left: number, right: number): number {
    if (left === 0 || right === 0) {
        return 0;
    }
    return GF_EXPONENT[GF_LOG[left] + GF_LOG[right]];
}

function buildReedSolomonDivisor(degree: number): Uint8Array {
    let coefficients = [1];
    for (let index = 0; index < degree; index += 1) {
        const nextCoefficients = new Array<number>(coefficients.length + 1).fill(0);
        const factor = GF_EXPONENT[index];
        for (let position = 0; position < coefficients.length; position += 1) {
            nextCoefficients[position] ^= coefficients[position];
            nextCoefficients[position + 1] ^= gfMultiply(coefficients[position], factor);
        }
        coefficients = nextCoefficients;
    }
    return Uint8Array.from(coefficients.slice(1));
}

function computeReedSolomonRemainder(data: Uint8Array, errorCorrectionLength: number): Uint8Array {
    const divisor = buildReedSolomonDivisor(errorCorrectionLength);
    const remainder = new Uint8Array(errorCorrectionLength);

    for (let index = 0; index < data.length; index += 1) {
        const factor = data[index] ^ remainder[0];
        remainder.copyWithin(0, 1);
        remainder[errorCorrectionLength - 1] = 0;
        if (factor !== 0) {
            for (
                let coefficientIndex = 0;
                coefficientIndex < errorCorrectionLength;
                coefficientIndex += 1
            ) {
                remainder[coefficientIndex] ^= gfMultiply(divisor[coefficientIndex], factor);
            }
        }
    }

    return remainder;
}

function appendBits(targetBits: number[], value: number, bitCount: number): void {
    for (let shift = bitCount - 1; shift >= 0; shift -= 1) {
        targetBits.push((value >>> shift) & 1);
    }
}

function encodeByteCodewords(
    payloadBytes: Uint8Array,
    specification: QrVersionSpecification,
): Uint8Array {
    const bits: number[] = [];
    // Byte mode indicator: 0100
    appendBits(bits, 0b0100, 4);
    // Byte mode character count indicator is 8 bits for versions 1..9
    appendBits(bits, payloadBytes.length, 8);
    for (let index = 0; index < payloadBytes.length; index += 1) {
        appendBits(bits, payloadBytes[index], 8);
    }

    const totalCapacityBits = specification.totalDataCodewords * 8;
    const terminatorLength = Math.min(4, totalCapacityBits - bits.length);
    appendBits(bits, 0, terminatorLength);

    while (bits.length % 8 !== 0) {
        bits.push(0);
    }

    const codewords = new Uint8Array(specification.totalDataCodewords);
    const byteLength = bits.length / 8;
    for (let byteIndex = 0; byteIndex < byteLength; byteIndex += 1) {
        let byteValue = 0;
        for (let bitOffset = 0; bitOffset < 8; bitOffset += 1) {
            byteValue = (byteValue << 1) | bits[byteIndex * 8 + bitOffset];
        }
        codewords[byteIndex] = byteValue;
    }

    const padBytes = [0xec, 0x11];
    for (let index = byteLength; index < specification.totalDataCodewords; index += 1) {
        codewords[index] = padBytes[(index - byteLength) % 2];
    }

    return codewords;
}

function interleaveBlocks(
    dataCodewords: Uint8Array,
    specification: QrVersionSpecification,
): number[] {
    const blockDataLength = specification.totalDataCodewords / specification.blockCount;
    const dataBlocks: Uint8Array[] = [];
    const errorCorrectionBlocks: Uint8Array[] = [];

    for (let blockIndex = 0; blockIndex < specification.blockCount; blockIndex += 1) {
        const start = blockIndex * blockDataLength;
        const slice = dataCodewords.slice(start, start + blockDataLength);
        dataBlocks.push(slice);
        errorCorrectionBlocks.push(
            computeReedSolomonRemainder(slice, specification.errorCorrectionPerBlock),
        );
    }

    const finalCodewords: number[] = [];
    for (let byteIndex = 0; byteIndex < blockDataLength; byteIndex += 1) {
        for (let blockIndex = 0; blockIndex < dataBlocks.length; blockIndex += 1) {
            finalCodewords.push(dataBlocks[blockIndex][byteIndex]);
        }
    }
    for (let byteIndex = 0; byteIndex < specification.errorCorrectionPerBlock; byteIndex += 1) {
        for (let blockIndex = 0; blockIndex < errorCorrectionBlocks.length; blockIndex += 1) {
            finalCodewords.push(errorCorrectionBlocks[blockIndex][byteIndex]);
        }
    }

    return finalCodewords;
}

function drawFinderPattern(
    modules: boolean[][],
    isFunction: boolean[][],
    topRow: number,
    leftColumn: number,
): void {
    const size = modules.length;
    for (let rowOffset = -1; rowOffset <= 7; rowOffset += 1) {
        for (let columnOffset = -1; columnOffset <= 7; columnOffset += 1) {
            const row = topRow + rowOffset;
            const column = leftColumn + columnOffset;
            if (row < 0 || row >= size || column < 0 || column >= size) {
                continue;
            }
            const insideOuter =
                rowOffset >= 0 && rowOffset <= 6 && columnOffset >= 0 && columnOffset <= 6;
            const onBorder =
                rowOffset === 0 || rowOffset === 6 || columnOffset === 0 || columnOffset === 6;
            const insideInner =
                rowOffset >= 2 && rowOffset <= 4 && columnOffset >= 2 && columnOffset <= 4;
            modules[row][column] = insideOuter && (onBorder || insideInner);
            isFunction[row][column] = true;
        }
    }
}

function drawAlignmentPattern(
    modules: boolean[][],
    isFunction: boolean[][],
    centerRow: number,
    centerColumn: number,
): void {
    for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
        for (let columnOffset = -2; columnOffset <= 2; columnOffset += 1) {
            const distance = Math.max(Math.abs(rowOffset), Math.abs(columnOffset));
            modules[centerRow + rowOffset][centerColumn + columnOffset] = distance !== 1;
            isFunction[centerRow + rowOffset][centerColumn + columnOffset] = true;
        }
    }
}

function computeFormatBitsLevelL(maskPattern: number): number {
    // Error correction level L = 0b01
    const data = (0b01 << 3) | maskPattern;
    let remainder = data << 10;
    const generator = 0x537;
    for (let bit = 14; bit >= 10; bit -= 1) {
        if ((remainder >>> bit) & 1) {
            remainder ^= generator << (bit - 10);
        }
    }
    return ((data << 10) | remainder) ^ 0x5412;
}

function computeVersionBits(version: number): number {
    let remainder = version << 12;
    const generator = 0x1f25;
    for (let bit = 17; bit >= 12; bit -= 1) {
        if ((remainder >>> bit) & 1) {
            remainder ^= generator << (bit - 12);
        }
    }
    return (version << 12) | remainder;
}

function drawFormatBits(modules: boolean[][], isFunction: boolean[][], maskPattern: number): void {
    const size = modules.length;
    const bits = computeFormatBitsLevelL(maskPattern);

    for (let index = 0; index <= 5; index += 1) {
        const bit = ((bits >>> index) & 1) === 1;
        modules[8][index] = bit;
        isFunction[8][index] = true;
    }
    modules[8][7] = ((bits >>> 6) & 1) === 1;
    modules[8][8] = ((bits >>> 7) & 1) === 1;
    modules[7][8] = ((bits >>> 8) & 1) === 1;
    isFunction[8][7] = true;
    isFunction[8][8] = true;
    isFunction[7][8] = true;

    for (let index = 9; index < 15; index += 1) {
        const bit = ((bits >>> index) & 1) === 1;
        modules[14 - index][8] = bit;
        isFunction[14 - index][8] = true;
    }

    for (let index = 0; index < 8; index += 1) {
        const bit = ((bits >>> index) & 1) === 1;
        modules[size - 1 - index][8] = bit;
        isFunction[size - 1 - index][8] = true;
    }
    for (let index = 8; index < 15; index += 1) {
        const bit = ((bits >>> index) & 1) === 1;
        modules[8][size - 15 + index] = bit;
        isFunction[8][size - 15 + index] = true;
    }

    modules[size - 8][8] = true;
    isFunction[size - 8][8] = true;
}

function drawVersionBits(modules: boolean[][], isFunction: boolean[][], version: number): void {
    if (version < 7) {
        return;
    }
    const size = modules.length;
    const bits = computeVersionBits(version);
    for (let index = 0; index < 18; index += 1) {
        const bit = ((bits >>> index) & 1) === 1;
        const major = Math.floor(index / 3);
        const minor = index % 3;
        modules[major][size - 11 + minor] = bit;
        isFunction[major][size - 11 + minor] = true;
        modules[size - 11 + minor][major] = bit;
        isFunction[size - 11 + minor][major] = true;
    }
}

function matchesMask(maskPattern: number, row: number, column: number): boolean {
    switch (maskPattern) {
        case 0:
            return (row + column) % 2 === 0;
        case 1:
            return row % 2 === 0;
        case 2:
            return column % 3 === 0;
        case 3:
            return (row + column) % 3 === 0;
        case 4:
            return (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0;
        case 5:
            return ((row * column) % 2) + ((row * column) % 3) === 0;
        case 6:
            return (((row * column) % 2) + ((row * column) % 3)) % 2 === 0;
        default:
            return (((row + column) % 2) + ((row * column) % 3)) % 2 === 0;
    }
}

function computePenaltyScore(modules: boolean[][]): number {
    const size = modules.length;
    let penalty = 0;

    for (let row = 0; row < size; row += 1) {
        let runColor = modules[row][0];
        let runLength = 1;
        for (let column = 1; column < size; column += 1) {
            if (modules[row][column] === runColor) {
                runLength += 1;
            } else {
                if (runLength >= 5) {
                    penalty += 3 + (runLength - 5);
                }
                runColor = modules[row][column];
                runLength = 1;
            }
        }
        if (runLength >= 5) {
            penalty += 3 + (runLength - 5);
        }
    }

    for (let column = 0; column < size; column += 1) {
        let runColor = modules[0][column];
        let runLength = 1;
        for (let row = 1; row < size; row += 1) {
            if (modules[row][column] === runColor) {
                runLength += 1;
            } else {
                if (runLength >= 5) {
                    penalty += 3 + (runLength - 5);
                }
                runColor = modules[row][column];
                runLength = 1;
            }
        }
        if (runLength >= 5) {
            penalty += 3 + (runLength - 5);
        }
    }

    for (let row = 0; row < size - 1; row += 1) {
        for (let column = 0; column < size - 1; column += 1) {
            const color = modules[row][column];
            if (
                modules[row][column + 1] === color &&
                modules[row + 1][column] === color &&
                modules[row + 1][column + 1] === color
            ) {
                penalty += 3;
            }
        }
    }

    return penalty;
}

export function generateQrMatrix(text: string): boolean[][] | null {
    const encodedBytes = new TextEncoder().encode(text);
    const specification = QR_VERSIONS_LEVEL_L.find(
        (candidate) => encodedBytes.length <= candidate.totalDataCodewords - 2,
    );
    if (!specification) {
        return null;
    }

    const dataCodewords = encodeByteCodewords(encodedBytes, specification);
    const allCodewords = interleaveBlocks(dataCodewords, specification);

    const size = specification.size;
    const baseModules = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
    const isFunction = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));

    drawFinderPattern(baseModules, isFunction, 0, 0);
    drawFinderPattern(baseModules, isFunction, 0, size - 7);
    drawFinderPattern(baseModules, isFunction, size - 7, 0);

    for (let position = 8; position < size - 8; position += 1) {
        const dark = position % 2 === 0;
        baseModules[6][position] = dark;
        isFunction[6][position] = true;
        baseModules[position][6] = dark;
        isFunction[position][6] = true;
    }

    const centers = specification.alignmentCenters;
    for (let rowIndex = 0; rowIndex < centers.length; rowIndex += 1) {
        for (let columnIndex = 0; columnIndex < centers.length; columnIndex += 1) {
            const isTopLeft = rowIndex === 0 && columnIndex === 0;
            const isTopRight = rowIndex === 0 && columnIndex === centers.length - 1;
            const isBottomLeft = rowIndex === centers.length - 1 && columnIndex === 0;
            if (!isTopLeft && !isTopRight && !isBottomLeft) {
                drawAlignmentPattern(
                    baseModules,
                    isFunction,
                    centers[rowIndex],
                    centers[columnIndex],
                );
            }
        }
    }

    drawFormatBits(baseModules, isFunction, 0);
    drawVersionBits(baseModules, isFunction, specification.version);

    const dataBits: boolean[] = [];
    for (const codeword of allCodewords) {
        for (let bitOffset = 7; bitOffset >= 0; bitOffset -= 1) {
            dataBits.push(((codeword >>> bitOffset) & 1) === 1);
        }
    }

    let bitCursor = 0;
    let rightColumn = size - 1;
    let upwardColumnPair = true;
    while (rightColumn >= 1) {
        if (rightColumn === 6) {
            rightColumn -= 1;
        }
        for (let step = 0; step < size; step += 1) {
            const row = upwardColumnPair ? size - 1 - step : step;
            for (let offset = 0; offset < 2; offset += 1) {
                const column = rightColumn - offset;
                if (!isFunction[row][column]) {
                    baseModules[row][column] =
                        bitCursor < dataBits.length ? dataBits[bitCursor] : false;
                    bitCursor += 1;
                }
            }
        }
        upwardColumnPair = !upwardColumnPair;
        rightColumn -= 2;
    }

    let bestMatrix: boolean[][] | null = null;
    let lowestPenalty = Number.POSITIVE_INFINITY;

    for (let maskPattern = 0; maskPattern < 8; maskPattern += 1) {
        const candidate = baseModules.map((rowValues, rowIndex) =>
            rowValues.map((value, columnIndex) =>
                isFunction[rowIndex][columnIndex]
                    ? value
                    : value !== matchesMask(maskPattern, rowIndex, columnIndex),
            ),
        );
        drawFormatBits(candidate, isFunction, maskPattern);
        const penalty = computePenaltyScore(candidate);
        if (penalty < lowestPenalty) {
            lowestPenalty = penalty;
            bestMatrix = candidate;
        }
    }

    return bestMatrix;
}

export function buildQrSvgPath(matrix: boolean[][]): string {
    const pathSegments: string[] = [];
    for (let row = 0; row < matrix.length; row += 1) {
        for (let column = 0; column < matrix[row].length; column += 1) {
            if (matrix[row][column]) {
                pathSegments.push(`M${column},${row}h1v1h-1z`);
            }
        }
    }
    return pathSegments.join('');
}
