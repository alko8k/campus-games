import Foundation

precondition(Room("https://campus.example/play/#ABC23")?.code == "ABC23")
for invalid in ["http://campus.example/#ABC23", "https://domain.example@elsewhere.example/#ABC23",
                "https://campus.example/?q=1#ABC23", "https://campus.example/#ABC2", "data:text/html,#ABC23"] {
    precondition(Room(invalid) == nil)
}
let flat = Orientation(topX: 0, topY: 1, topZ: 0, rightZ: 0, faceZ: 1)
precondition(flat.alpha == 0 && flat.beta == 0 && flat.gamma == 0)
let right = Orientation(topX: 1, topY: 0, topZ: 0, rightZ: 0, faceZ: 1)
precondition(right.alpha == -90)
let up = Orientation(topX: 0, topY: 0, topZ: 1, rightZ: 0, faceZ: 0)
precondition(up.beta == 90)
print("Room validation and orientation checks passed")
