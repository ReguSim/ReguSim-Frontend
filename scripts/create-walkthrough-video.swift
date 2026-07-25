import AppKit
import AVFoundation
import CoreVideo
import Foundation

struct FrameSpec {
  let url: URL
  let duration: Int
}

let arguments = CommandLine.arguments
guard arguments.count >= 4, (arguments.count - 2).isMultiple(of: 2) else {
  fputs("Usage: create-walkthrough-video.swift OUTPUT.mp4 FRAME.png DURATION_SECONDS [... ]\n", stderr)
  exit(2)
}

let outputURL = URL(fileURLWithPath: arguments[1])
guard !FileManager.default.fileExists(atPath: outputURL.path) else {
  fputs("Refusing to overwrite existing file: \(outputURL.path)\n", stderr)
  exit(2)
}

var frames: [FrameSpec] = []
for index in stride(from: 2, to: arguments.count, by: 2) {
  guard let duration = Int(arguments[index + 1]), duration > 0 else {
    fputs("Frame duration must be a positive whole second.\n", stderr)
    exit(2)
  }
  let url = URL(fileURLWithPath: arguments[index])
  guard FileManager.default.fileExists(atPath: url.path) else {
    fputs("Frame does not exist: \(url.path)\n", stderr)
    exit(2)
  }
  frames.append(FrameSpec(url: url, duration: duration))
}

let width = 1920
let height = 1080
let frameRate: Int32 = 30
let writer = try AVAssetWriter(outputURL: outputURL, fileType: .mp4)
let videoSettings: [String: Any] = [
  AVVideoCodecKey: AVVideoCodecType.h264,
  AVVideoWidthKey: width,
  AVVideoHeightKey: height,
  AVVideoCompressionPropertiesKey: [
    AVVideoAverageBitRateKey: 8_000_000,
    AVVideoProfileLevelKey: AVVideoProfileLevelH264HighAutoLevel,
  ],
]
let input = AVAssetWriterInput(mediaType: .video, outputSettings: videoSettings)
input.expectsMediaDataInRealTime = false
let adaptor = AVAssetWriterInputPixelBufferAdaptor(
  assetWriterInput: input,
  sourcePixelBufferAttributes: [
    kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
    kCVPixelBufferWidthKey as String: width,
    kCVPixelBufferHeightKey as String: height,
  ],
)

guard writer.canAdd(input) else {
  fputs("Cannot add video input to MP4 writer.\n", stderr)
  exit(1)
}
writer.add(input)
guard writer.startWriting() else {
  fputs("Cannot start MP4 writer: \(writer.error?.localizedDescription ?? "unknown error")\n", stderr)
  exit(1)
}
writer.startSession(atSourceTime: .zero)

func makePixelBuffer(from image: NSImage) -> CVPixelBuffer? {
  var buffer: CVPixelBuffer?
  let status = CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &buffer)
  guard status == kCVReturnSuccess, let pixelBuffer = buffer else { return nil }

  guard let source = image.cgImage(forProposedRect: nil, context: nil, hints: nil) else { return nil }
  CVPixelBufferLockBaseAddress(pixelBuffer, [])
  defer { CVPixelBufferUnlockBaseAddress(pixelBuffer, []) }

  guard let context = CGContext(
    data: CVPixelBufferGetBaseAddress(pixelBuffer),
    width: width,
    height: height,
    bitsPerComponent: 8,
    bytesPerRow: CVPixelBufferGetBytesPerRow(pixelBuffer),
    space: CGColorSpaceCreateDeviceRGB(),
    bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue
  ) else { return nil }

  context.setFillColor(NSColor.black.cgColor)
  context.fill(CGRect(x: 0, y: 0, width: width, height: height))
  let scale = max(CGFloat(width) / CGFloat(source.width), CGFloat(height) / CGFloat(source.height))
  let drawWidth = CGFloat(source.width) * scale
  let drawHeight = CGFloat(source.height) * scale
  let destination = CGRect(
    x: (CGFloat(width) - drawWidth) / 2,
    y: (CGFloat(height) - drawHeight) / 2,
    width: drawWidth,
    height: drawHeight,
  )
  context.draw(source, in: destination)
  return pixelBuffer
}

var frameIndex: Int64 = 0
for frame in frames {
  guard let image = NSImage(contentsOf: frame.url), let pixelBuffer = makePixelBuffer(from: image) else {
    fputs("Cannot render frame: \(frame.url.path)\n", stderr)
    exit(1)
  }
  let repeatCount = frame.duration * Int(frameRate)
  for _ in 0..<repeatCount {
    while !input.isReadyForMoreMediaData {
      RunLoop.current.run(until: Date(timeIntervalSinceNow: 0.005))
    }
    let presentationTime = CMTime(value: frameIndex, timescale: frameRate)
    guard adaptor.append(pixelBuffer, withPresentationTime: presentationTime) else {
      fputs("Cannot append frame: \(writer.error?.localizedDescription ?? "unknown error")\n", stderr)
      exit(1)
    }
    frameIndex += 1
  }
}

input.markAsFinished()
let group = DispatchGroup()
group.enter()
writer.finishWriting { group.leave() }
group.wait()

guard writer.status == .completed else {
  fputs("MP4 creation failed: \(writer.error?.localizedDescription ?? "unknown error")\n", stderr)
  exit(1)
}

print("Created \(outputURL.path) with \(frameIndex) frames at \(width)x\(height).")
